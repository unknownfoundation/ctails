// The stylesheet builder preserves rule order and reports faults before copying resources.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	cpSync,
	mkdirSync,
	readFileSync,
	renameSync,
	symlinkSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { it } from "node:test";
import { renderScreenStyles } from "../../../scripts/build/css.mjs";
import { ROOT, copyFixtureFiles } from "../../lib/roots.mjs";
import {
	copySourceFiles,
	makeTree,
	pageSettingsSource,
	removeTrees,
} from "../checks/tree.mjs";

function copyStylesBuilder(root) {
	copyFixtureFiles(root, ["scripts/build/bundle-settings.mjs"]);
	copySourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const script = "scripts/build/css.mjs";
	mkdirSync(join(root, "scripts/build"), { recursive: true });
	copyFileSync(
		new URL("../../../" + script, import.meta.url),
		join(root, script),
	);
	return script;
}

function makeStylesFixture(t, site, files) {
	const root = makeTree({
		...files,
		[`src/${site}/pages/config.mjs`]: {
			styles: {
				entry: `src/${site}/styles/app.css`,
				layer: site,
				out: site + "/style.css",
			},
		},
	});
	t.after(removeTrees);
	const script = copyStylesBuilder(root);
	return { root, script };
}

it("N032 a stylesheet failure stops the product build before resource copying", (t) => {
	const sentinel = "resource-copy.txt";
	const root = makeTree({
		"src/cloudsoup/pages/config.mjs": {
			styles: {
				entry: "src/cloudsoup/styles/app.css",
				layer: "cloudsoup",
				out: "cloudsoup/style.css",
			},
		},
		"src/cloudsoup/styles/app.css": '@import "../../shared/missing.css";',
		"src/cloudsoup/pages/render-pages.mjs": 'console.log("page stage ran");',
		"scripts/build/dist.mjs": `import { writeFileSync } from 'node:fs'; writeFileSync('${sentinel}', 'resources ran');`,
		[sentinel]: "previous resources",
	});
	t.after(removeTrees);
	copySourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	copyFixtureFiles(root, ["src/shared/lib/escape.mjs"]);
	mkdirSync(join(root, "scripts/check"), { recursive: true });
	cpSync(
		new URL("../../../scripts/lib/", import.meta.url),
		join(root, "scripts/lib"),
		{ recursive: true },
	);
	cpSync(
		new URL("../../../scripts/check/html.mjs", import.meta.url),
		join(root, "scripts/check/html.mjs"),
	);
	for (const file of [
		"build.mjs",
		"css.mjs",
		"bundle-settings.mjs",
		"node-version.mjs",
		"site.mjs",
		"product.mjs",
		"site-page.mjs",
		"parts.mjs",
		"robots.mjs",
		"words.mjs",
		"build-inventory.mjs",
	]) {
		copyFileSync(
			new URL(`../../../scripts/build/${file}`, import.meta.url),
			join(root, "scripts/build", file),
		);
	}
	const build = () =>
		spawnSync(process.execPath, ["scripts/build/build.mjs", "cloudsoup"], {
			cwd: root,
			encoding: "utf8",
		});
	const refused = build();
	assert.equal(
		readFileSync(join(root, sentinel), "utf8"),
		"previous resources",
	);
	assert.equal(refused.status, 1, refused.stderr);
	assert.match(refused.stdout, /page stage ran/);
	assert.match(refused.stderr, /shared\/missing\.css/);

	mkdirSync(join(root, "src/shared"), { recursive: true });
	writeFileSync(join(root, "src/shared/missing.css"), "p { color: red; }");
	const passed = build();
	assert.equal(passed.status, 0, passed.stderr);
	assert.equal(readFileSync(join(root, sentinel), "utf8"), "resources ran");
});

it("N033 keeps the configured stylesheet order and writes the same bytes on repeat builds", (t) => {
	const site = "cloudsoup";
	const first = "src/shared/z.css";
	const second = "src/shared/a.css";
	const { root, script } = makeStylesFixture(t, site, {
		[first]: ".first { color: red; }",
		[second]: ".second { color: blue; }",
		[`src/${site}/styles/app.css`]:
			'@import "../../shared/z.css";\n@import "../../shared/a.css";',
	});
	const build = () => {
		const result = spawnSync(process.execPath, [script, site], {
			cwd: root,
			encoding: "utf8",
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /2 sources in one layer.*0 faults/);
		return readFileSync(join(root, `dist/${site}/style.css`));
	};
	const css = build();
	assert.deepEqual(css.toString().match(/color:\s*(?:red|blue|#00f)/g), [
		"color:red",
		"color:#00f",
	]);
	assert.deepEqual(build(), css);
});

it("joins stylesheet rules in order without source paths or file names", (t) => {
	const site = "cloudsunset";
	const first = "src/shared/shared-first.css";
	const second = "src/cloudsunset/local-last.css";
	const { root, script } = makeStylesFixture(t, site, {
		[first]: "/* Authored reason */\na { color: red; }",
		[second]: "b { color: blue; }",
		[`src/${site}/styles/app.css`]:
			'@import "../../shared/shared-first.css";\n@import "../local-last.css";',
	});
	const result = spawnSync(process.execPath, [join(root, script), site], {
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /2 sources in one layer.*0 faults/);
	const css = readFileSync(join(root, `dist/${site}/style.css`), "utf8");
	assert.deepEqual(css.match(/[ab]\{color:(?:red|blue|#00f)\}/g), [
		"a{color:red}",
		"b{color:#00f}",
	]);
	assert.match(css, new RegExp(`@layer ${site};\\s*@layer ${site}\\s*\\{`));
	assert.doesNotMatch(
		css,
		/(?:shared-first|local-last)\.css|(?:src|packages|scripts)\/|\bbuild\.json\b/,
	);
});

it("moving and renaming a listed stylesheet and its motion preserves the delivered bytes", (t) => {
	const site = "cloudsoup";
	const app = "src/" + site;
	const css = "family/chip/chip.css";
	const root = makeTree({
		["packages/" + css]: "p { color: red; }",
		"packages/family/chip/chip.motion.css": "p { transition: color 1s; }",
		[app + "/pages/config.mjs"]: "{}",
	});
	t.after(removeTrees);
	copySourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const scripts = join(root, "scripts/build");
	mkdirSync(scripts, { recursive: true });
	const builder = join(scripts, "css.mjs");
	copyFixtureFiles(root, ["scripts/build/bundle-settings.mjs"]);
	copyFileSync(
		new URL("../../../scripts/build/css.mjs", import.meta.url),
		builder,
	);

	function bundle(path) {
		const entry = join(app, "styles/app.css");
		mkdirSync(join(root, app, "styles"), { recursive: true });
		writeFileSync(
			join(root, entry),
			[path, path.replace(/\.css$/, ".motion.css")]
				.map((file) => `@import "${relative(join(app, "styles"), file)}";`)
				.join("\n"),
		);
		writeFileSync(
			join(root, app, "pages/config.mjs"),
			pageSettingsSource({
				styles: { entry, layer: site, out: site + "/style.css" },
			}),
		);
		const run = spawnSync(process.execPath, [builder, site], {
			encoding: "utf8",
		});
		assert.equal(run.status, 0, run.stderr);
		return readFileSync(join(root, "dist", site, "style.css"));
	}

	const reference = bundle("packages/" + css);
	assert.deepEqual(
		reference.toString().match(/color:red|transition:color 1s/g),
		["color:red", "transition:color 1s"],
	);
	mkdirSync(join(root, "src"), { recursive: true });
	renameSync(join(root, "packages/family"), join(root, "src/shared"));
	renameSync(join(root, "src/shared/chip"), join(root, "src/shared/badge"));
	renameSync(
		join(root, "src/shared/badge/chip.css"),
		join(root, "src/shared/badge/badge.css"),
	);
	renameSync(
		join(root, "src/shared/badge/chip.motion.css"),
		join(root, "src/shared/badge/badge.motion.css"),
	);
	rmSync(join(root, "dist", site, "style.css"));
	assert.deepEqual(bundle("src/shared/badge/badge.css"), reference);
});

it("resolves the same media token in token blocks and stylesheets", (t) => {
	const site = "cloudsoup";
	const query = "(width < 30rem)";
	const { root, script } = makeStylesFixture(t, site, {
		"src/shared/scale.tokens.json": {
			items: [
				{
					selector: ":root",
					tokens: [{ name: "--q-compact", $value: query }],
				},
			],
		},
		"src/shared/site.tokens.json": {
			items: [
				{
					selector: ".panel",
					media: "(--q-compact)",
					tokens: [{ name: "--panel-size", $value: "2rem" }],
				},
			],
		},
		"src/shared/panel.css":
			"@media (--q-compact) {.panel { width: var(--panel-size); }}",
		[`src/${site}/styles/app.css`]: [
			'@import "../../shared/scale.tokens.json";',
			'@import "../../shared/site.tokens.json";',
			'@import "../../shared/panel.css";',
		].join("\n"),
	});
	const run = spawnSync(process.execPath, [join(root, script), site], {
		encoding: "utf8",
	});
	assert.equal(run.status, 0, run.stderr);
	const css = readFileSync(join(root, "dist", site, "style.css"), "utf8");
	assert.match(css, /@media ?\(width<30rem\)\{[^}]*--panel-size:\s*2rem/);
	assert.match(css, /width:var\(--panel-size\)/);
	assert.doesNotMatch(css, /@media ?\(--q-compact\)/);
});

it("shares application media queries with a screen bundle without emitting the tokens again", async (t) => {
	const site = "cloudsoup";
	const application = `src/${site}/styles/app.css`;
	const screen = `src/${site}/styles/screen.css`;
	const { root } = makeStylesFixture(t, site, {
		[application]: '@import "../../shared/scale.tokens.json";',
		[screen]: '@import "../../shared/panel.css";',
		"src/shared/scale.tokens.json": {
			items: [
				{
					selector: ":root",
					tokens: [{ name: "--q-compact", $value: "(width < 30rem)" }],
				},
			],
		},
		"src/shared/panel.css": "@media (--q-compact) {.panel { width: 2rem; }}",
	});
	const linkedRoot = join(makeTree(), "linked");
	symlinkSync(root, linkedRoot, "dir");
	const [[name, css]] = await renderScreenStyles(
		{
			styles: { entry: application, layer: site },
			screenStyles: { "screen.css": screen },
		},
		linkedRoot,
	);
	assert.equal(name, "screen.css");
	assert.match(css, /@media ?\(width<30rem\)\{\.panel\{width:2rem/);
	assert.doesNotMatch(css, /--q-compact/);
});
