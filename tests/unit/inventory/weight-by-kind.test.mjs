// The same picture reached twice and a font in an imported sheet distinguish first-load totals.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	readFileSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderScreenStyles } from "../../../scripts/build/css.mjs";
import {
	makeTree,
	removeTrees,
	runCheck,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";

const tool = fileURLToPath(
	new URL("../../../scripts/inventory/weight-by-kind.mjs", import.meta.url),
);

function makeDeliveryTree(files) {
	const root = makeTree({
		LICENSE: "Code licence",
		"LICENSE-CONTENT": "Content licence",
		...files,
	});
	cpSync(new URL("../../../scripts/", import.meta.url), join(root, "scripts"), {
		recursive: true,
	});
	symlinkSync(
		new URL("../../../node_modules", import.meta.url),
		join(root, "node_modules"),
		"dir",
	);
	writeFixtureSiteRegistry(root);
	return root;
}

function build(root, step, product) {
	const result = spawnSync(
		process.execPath,
		[join(root, "scripts/build", `${step}.mjs`), product],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr + result.stdout);
}

describe("weight by kind", () => {
	after(removeTrees);
	it("accounts for every first-load file once and totals the bytes by kind", () => {
		const html =
			'<main><img src="a.svg"><script src="go.js"></script></main><link rel="stylesheet" href="/soup/one.css"><link rel="preload" href="meta.json" as="fetch">';
		const css = '@import "two.css";';
		const imported = "a{background:url(a.svg)} @font-face{src:url(face.woff2)}";
		const files = {
			"index.html": html,
			"one.css": css,
			"two.css": imported,
			"meta.json": "{}",
			"face.woff2": "font bytes",
			"go.js": "go();",
			"a.svg": "é",
		};
		const total = Buffer.byteLength(html + css + imported + "go();é{}");
		const root = makeTree({
			...Object.fromEntries(
				Object.entries(files).map(([name, text]) => [
					"dist/soup/" + name,
					text,
				]),
			),
			"scripts/check/weight/sites.json": ["soup"],
			"scripts/check/weight/budgets.json": { default: total, sites: {} },
		});
		const run = spawnSync(
			process.execPath,
			[tool, join(root, "dist/soup/index.html")],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 0, run.stderr);
		assert.ok(
			run.stdout.includes(
				"6 files including the page, " + total + " first-load bytes",
			),
		);
		const delivered = [
			...run.stdout.matchAll(
				/^(html|stylesheet|script|picture|other)\t(\d+)\t(.+)$/gm,
			),
		]
			.map(([, kind, bytes, file]) => [file, kind, Number(bytes)])
			.sort();
		assert.deepEqual(delivered, [
			["soup/a.svg", "picture", 2],
			["soup/go.js", "script", 5],
			["soup/index.html", "html", Buffer.byteLength(html)],
			["soup/meta.json", "other", 2],
			["soup/one.css", "stylesheet", Buffer.byteLength(css)],
			["soup/two.css", "stylesheet", Buffer.byteLength(imported)],
		]);
		assert.match(run.stdout, /markup\t17\t1\timg/);
		assert.match(run.stdout, /script\t5\tsoup\/go.js/);
		assert.match(run.stdout, /picture\t2\tsoup\/a.svg/);
		const sections = [...run.stdout.matchAll(/^html section\t(\d+)/gm)];
		assert.equal(
			sections.reduce((sum, match) => sum + Number(match[1]), 0),
			Buffer.byteLength(html),
		);
		const kinds = [...run.stdout.matchAll(/^html kind\t(\d+)/gm)];
		assert.equal(
			kinds.reduce((sum, match) => sum + Number(match[1]), 0),
			Buffer.byteLength(html),
		);
		const check = runCheck("weight", root);
		assert.equal(check.code, 0, check.stderr || check.lines.join("\n"));
		assert.ok(
			check.lines.some((line) => line.includes("largest " + total + " bytes")),
		);
		const totals = [...run.stdout.matchAll(/^total\t(\d+)\t(.+)$/gm)]
			.map(([, bytes, kind]) => [kind, Number(bytes)])
			.sort();
		assert.deepEqual(totals, [
			["html", Buffer.byteLength(html)],
			["other", 2],
			["picture", 2],
			["script", 5],
			["stylesheet", Buffer.byteLength(css + imported)],
		]);
		assert.equal(
			totals.reduce((sum, [, bytes]) => sum + bytes, 0),
			total,
		);
	});

	it("reports only delivered stylesheet bytes even when their sources are known", () => {
		const app = "src/soup";
		const first = `${app}/components/first.css`;
		const second = `${app}/components/second.css`;
		const firstSource = "/* Keep this reason */\na { color: red; }";
		const secondSource = "b {\n  color: blue;\n}";
		const html =
			'<link rel="stylesheet" href="main.css"><link rel="stylesheet" href="unlisted.css">';
		const unlisted =
			"/* ---------- src/soup/components/old.css ---------- */\na{color:red}";
		const css = "@layer soup;\n@layer soup {\na{color:red}b{color:#00f}\n}\n";
		const root = makeDeliveryTree({
			[`${app}/pages/config.mjs`]: {
				styles: {
					entry: `${app}/styles/app.css`,
					layer: "soup",
					out: "soup/main.css",
				},
			},
			[`${app}/styles/app.css`]:
				'@import "../components/first.css";\n@import "../components/second.css";',
			[first]: firstSource,
			[second]: secondSource,
			[`dist/soup/index.html`]: html,
			[`dist/soup/unlisted.css`]: unlisted,
		});
		build(root, "css", "soup");
		build(root, "dist", "soup");
		assert.equal(readFileSync(join(root, "dist/soup/main.css"), "utf8"), css);
		const run = spawnSync(
			process.execPath,
			[tool, join(root, "dist/soup/index.html")],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 0, run.stderr);
		assert.equal(
			readFileSync(join(root, "dist/soup/unlisted.css"), "utf8"),
			unlisted,
		);
		assert.ok(
			run.stdout.includes(
				`3 files including the page, ${Buffer.byteLength(html + css + unlisted)} first-load bytes`,
			),
		);
		assert.match(
			run.stdout,
			new RegExp(
				`^stylesheet\\t${Buffer.byteLength(css)}\\tsoup/main\\.css$`,
				"m",
			),
		);
		assert.match(
			run.stdout,
			new RegExp(
				`^stylesheet\\t${Buffer.byteLength(unlisted)}\\tsoup/unlisted\\.css$`,
				"m",
			),
		);
		assert.deepEqual(
			run.stdout
				.split("\n")
				.filter(
					(line) =>
						/^css section\t/.test(line) ||
						[first, second, "src/soup/components/old.css"].some((source) =>
							line.includes(source),
						) ||
						(!line.startsWith("html section\t") &&
							/\(head\)|\(not attributed\)/.test(line)),
				),
			[],
		);
	});

	it("the inventory ignores a stale delivery record beside a standalone distribution", () => {
		const root = makeTree({
			"dist/soup/index.html": '<link rel="stylesheet" href="main.css">',
			"dist/soup/main.css": "a{color:red}",
		});
		const report = () =>
			spawnSync(process.execPath, [tool, join(root, "dist/soup/index.html")], {
				encoding: "utf8",
			});
		const clean = report();
		assert.equal(clean.status, 0, clean.stderr);
		assert.ok(
			clean.stdout.split("\n").includes("stylesheet\t12\tsoup/main.css"),
		);
		const folder = join(root, ".cache/build-records");
		mkdirSync(folder, { recursive: true });
		const stale = join(folder, "soup.json");
		const corrupt = "not JSON";
		writeFileSync(stale, corrupt);
		assert.equal(readFileSync(stale, "utf8"), corrupt);
		const run = report();
		assert.equal(run.status, 0, run.stderr);
		assert.equal(run.stdout, clean.stdout);
		assert.equal(readFileSync(stale, "utf8"), corrupt);
	});

	for (const file of ["components.css", "screens.css", "table.css"]) {
		it(`reports the delivered ${file} bytes in the first-load total`, async () => {
			const app = "src/cloudforest";
			const first = "src/shared/views/controls/button.css";
			const second = `${app}/components/shared/page/page.css`;
			const firstSource = "button{color:red}";
			const secondSource = "main{background:blue}";
			const manifest = {
				styles: {
					entry: "src/cloudforest/styles/app.css",
					layer: "cloud",
					out: "cloudforest/cloudforest.css",
				},
				screenStyles: { [file]: `${app}/styles/${file}` },
			};
			const html = `<link rel="stylesheet" href="${file}">`;
			const root = makeDeliveryTree({
				[`${app}/pages/config.mjs`]: manifest,
				[`${app}/styles/${file}`]:
					'@import "../../shared/views/controls/button.css";\n@import "../components/shared/page/page.css";',
				[first]: firstSource,
				[second]: secondSource,
				[`dist/cloudforest/index.html`]: html,
			});
			const dist = join(root, "dist/cloudforest");
			mkdirSync(dist, { recursive: true });
			const sheets = await renderScreenStyles(manifest, root);
			assert.deepEqual(
				sheets.map(([name]) => name),
				[file],
			);
			const [[, css]] = sheets;
			writeFileSync(join(dist, file), css);
			build(root, "dist", "cloudforest");
			const run = spawnSync(
				process.execPath,
				[tool, join(dist, "index.html")],
				{ encoding: "utf8" },
			);
			assert.equal(run.status, 0, run.stderr);
			const total = Buffer.byteLength(html) + Buffer.byteLength(css);
			assert.ok(
				run.stdout.includes(
					`2 files including the page, ${total} first-load bytes`,
				),
			);
			assert.ok(
				run.stdout
					.split("\n")
					.includes(
						`stylesheet\t${Buffer.byteLength(css)}\tcloudforest/${file}`,
					),
			);
		});
	}

	for (const containingProduct of ["cloudforest", "cloudsunset"]) {
		it(`reports the delivered Forest stylesheet bytes from ${containingProduct}'s page`, async () => {
			const forest = "src/cloudforest";
			const first = "src/shared/views/controls/button.css";
			const second = `${forest}/components/shared/page/page.css`;
			const firstSource = "button{color:red}";
			const secondSource = "main{background:blue}";
			const manifest = {
				styles: {
					entry: "src/cloudforest/styles/app.css",
					layer: "cloud",
					out: "cloudforest/cloudforest.css",
				},
				screenStyles: { "table.css": `${forest}/styles/table.css` },
			};
			const html = '<link rel="stylesheet" href="../cloudforest/table.css">';
			const page = `dist/${containingProduct}/index.html`;
			const root = makeDeliveryTree({
				[`${forest}/pages/config.mjs`]: manifest,
				[`${forest}/styles/table.css`]:
					'@import "../../shared/views/controls/button.css";\n@import "../components/shared/page/page.css";',
				"src/cloudsunset/pages/config.mjs": {
					styles: {
						entry: "src/cloudsunset/styles/app.css",
						layer: "cloud",
						out: "cloudsunset/sunset.css",
					},
				},
				"src/cloudsunset/sunset.css": "body{color:green}",
				[first]: firstSource,
				[second]: secondSource,
				[page]: html,
			});
			const dist = join(root, "dist/cloudforest");
			mkdirSync(dist, { recursive: true });
			const [[file, css]] = await renderScreenStyles(manifest, root);
			writeFileSync(join(dist, file), css);
			build(root, "dist", containingProduct);
			const run = spawnSync(process.execPath, [tool, join(root, page)], {
				encoding: "utf8",
			});
			assert.equal(run.status, 0, run.stderr);
			assert.ok(
				run.stdout.includes(
					`2 files including the page, ${Buffer.byteLength(html + css)} first-load bytes`,
				),
			);
			assert.ok(
				run.stdout
					.split("\n")
					.includes(
						`stylesheet\t${Buffer.byteLength(css)}\tcloudforest/${file}`,
					),
			);
		});
	}
});
