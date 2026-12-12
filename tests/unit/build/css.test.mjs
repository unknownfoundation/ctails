// The stylesheet builder preserves rule order and reports faults before copying resources.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	cpSync,
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { copyFixtureFiles } from "../../lib/roots.mjs";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";

it("N032 a stylesheet failure stops the product build before resource copying", (t) => {
	const sentinel = "resource-copy.txt";
	const root = makeTree({
		"src/cloudsoup/build.json": {
			styles: {
				files: ["src/shared/missing.css"],
				layer: "cloudsoup",
				out: "cloudsoup/style.css",
			},
		},
		"src/cloudsoup/build.mjs": 'console.log("page stage ran");',
		"scripts/build/dist.mjs": `import { writeFileSync } from 'node:fs'; writeFileSync('${sentinel}', 'resources ran');`,
		[sentinel]: "previous resources",
	});
	t.after(removeTrees);
	copySourceFiles(root);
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
	const root = makeTree({
		[first]: ".first { color: red; }",
		[second]: ".second { color: blue; }",
		[`src/${site}/build.json`]: {
			styles: { files: [first, second], layer: site, out: site + "/style.css" },
		},
	});
	t.after(removeTrees);
	copySourceFiles(root);
	const script = "scripts/build/css.mjs";
	mkdirSync(join(root, "scripts/build"), { recursive: true });
	copyFileSync(
		new URL("../../../" + script, import.meta.url),
		join(root, script),
	);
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
	assert.deepEqual(css.toString().match(/color:\s*(?:red|blue)/g), [
		"color: red",
		"color: blue",
	]);
	assert.deepEqual(build(), css);
});

it("joins stylesheet rules in order without source paths or file names", (t) => {
	const site = "cloudsunset";
	const first = "src/shared/shared-first.css";
	const second = "src/cloudsunset/local-last.css";
	const root = makeTree({
		[first]: "/* Authored reason */\na { color: red; }",
		[second]: "b { color: blue; }",
		[`src/${site}/build.json`]: {
			styles: { files: [first, second], layer: site, out: site + "/style.css" },
		},
	});
	t.after(removeTrees);
	copySourceFiles(root);
	const script = "scripts/build/css.mjs";
	mkdirSync(join(root, "scripts/build"), { recursive: true });
	copyFileSync(
		new URL("../../../" + script, import.meta.url),
		join(root, script),
	);
	const result = spawnSync(process.execPath, [join(root, script), site], {
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /2 sources in one layer.*0 faults/);
	const css = readFileSync(join(root, `dist/${site}/style.css`), "utf8");
	assert.deepEqual(css.match(/[ab] \{ color: (?:red|blue); \}/g), [
		"a { color: red; }",
		"b { color: blue; }",
	]);
	assert.match(css, /\/\* Authored reason \*\//);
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
		[app + "/build.json"]: "{}",
	});
	t.after(removeTrees);
	copySourceFiles(root);
	const scripts = join(root, "scripts/build");
	mkdirSync(scripts, { recursive: true });
	const builder = join(scripts, "css.mjs");
	copyFileSync(
		new URL("../../../scripts/build/css.mjs", import.meta.url),
		builder,
	);

	function bundle(path) {
		writeFileSync(
			join(root, app, "build.json"),
			JSON.stringify({
				styles: { files: [path], layer: site, out: site + "/style.css" },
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
		reference.toString().match(/p \{ (?:color: red|transition: color 1s); \}/g),
		["p { color: red; }", "p { transition: color 1s; }"],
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
