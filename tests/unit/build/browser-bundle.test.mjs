// The explicit browser entry refuses missing dependencies, cycles and import-time work.
import {
	pageSettingsSource,
	writeFixtureSiteRegistry,
} from "../checks/tree.mjs";
import assert from "node:assert/strict";
import {
	mkdirSync,
	mkdtempSync,
	writeFileSync,
	readFileSync,
	symlinkSync,
	rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { spawnSync } from "node:child_process";
import { ROOT, copyFixtureFiles } from "../../lib/roots.mjs";
import {
	browserBundle,
	browserModulePaths,
	browserScriptSourcePaths,
} from "../../../scripts/build/browser-bundle.mjs";
import { soundsPlayed } from "../../../scripts/build/sound.mjs";

const entry = "src/demo/page.mjs";
const dependency = "src/demo/feature.mjs";

function rootWith(t, files) {
	const scratch = join(ROOT, ".tmp");
	mkdirSync(scratch, { recursive: true });
	const root = mkdtempSync(join(scratch, "module-graph-"));
	t.after(() => rmSync(root, { recursive: true }));
	Object.entries(files).forEach(([file, source]) => {
		mkdirSync(join(root, dirname(file)), { recursive: true });
		writeFileSync(
			join(root, file),
			file.endsWith("/pages/config.mjs") ? pageSettingsSource(source) : source,
		);
	});
	writeFixtureSiteRegistry(root);
	return root;
}

function bundle(root) {
	const inputs = browserModulePaths(root, entry);
	const { text } = browserBundle(root, {
		contents: 'import { startPage } from "./' + entry + '"; startPage();',
		output: "app.js",
	});
	return { inputs, text };
}

it("the module entry explicitly imports its feature and only starts it when called", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { out.value = count(); }',
		[dependency]: "export function count() { return 3; }",
	});
	const { inputs, text } = bundle(root);
	assert.deepEqual(inputs, [dependency, entry]);
	const out = {};
	runInNewContext(text, { out });
	assert.equal(out.value, 3);
});

it("the module entry refuses a missing import", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
	});
	assert.throws(() => bundle(root), /missing source file: .*feature\.mjs/);
});

it("the module entry refuses a missing export", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
		[dependency]: "export function other() { return 3; }",
	});
	assert.throws(() => bundle(root), /No matching export.*count/s);
});

it("the module entry refuses a cyclic dependency", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
		[dependency]:
			'import { startPage } from "./page.mjs"; export function count() { return startPage(); }',
	});
	assert.throws(
		() => bundle(root),
		/browser module cycle:.*page\.mjs.*feature\.mjs.*page\.mjs/,
	);
});

it("the module entry refuses an effect in a top-level initializer", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { target } from "./feature.mjs"; export function startPage() { return target; }',
		[dependency]: 'export const target = document.querySelector("main");',
	});
	assert.throws(() => bundle(root), /feature\.mjs: effect at import/);
});

for (const [position, declaration] of [
	["object binding default", "const { title = document.title } = {};"],
	["array binding default", "const [title = document.title] = [];"],
	[
		"nested binding default",
		"const { details: { title = document.title } = {} } = {};",
	],
	["computed binding key", "const { [document.title]: title } = {};"],
	["tagged template", "const title = readTitle`title`;"],
	["deletion", "const title = delete record.title;"],
	["class static block", "const Title = class { static { throw 1; } };"],
])
	it("the module entry refuses an effect in a top-level " + position, (t) => {
		const root = rootWith(t, {
			[entry]: 'import "./feature.mjs"; export function startPage() {}',
			[dependency]: declaration,
		});
		assert.throws(() => bundle(root), /feature\.mjs: effect at import/);
	});

it("the module rule reports the source boundary for a module outside src", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import "../../scripts/build/clock-figure.mjs"; export function startPage() {}',
		"scripts/build/clock-figure.mjs": "export const figure = 1;",
	});
	assert.throws(() => bundle(root), /browser code lives under src\//);
});

it("the module entry permits inert binding patterns and deferred defaults", (t) => {
	const root = rootWith(t, {
		[entry]:
			'import { readTitle } from "./feature.mjs"; export function startPage() { return readTitle("ready"); }',
		[dependency]:
			'const key = "title"; const { [key]: title = "ready" } = {}; const [nested = title] = []; export function readTitle(value = document.title) { return value || nested; }',
	});
	assert.doesNotThrow(() => bundle(root));
});

it("the sound-name check scans an imported module rather than all names in its folder", (t) => {
	const root = rootWith(t, {
		"src/demo/pages/config.mjs": JSON.stringify({ scripts: { entry } }),
		[entry]:
			'import { cue } from "./feature.mjs"; export function startPage() { cue(); }',
		[dependency]: "export function cue() { play('unexpected'); }",
		"src/demo/unused.mjs": "export function discarded() { play('unreached'); }",
	});
	const findings = [];
	soundsPlayed(
		{ entry },
		{ sounds: {} },
		(warning) => findings.push(warning),
		root,
	);
	assert.deepEqual(findings, [
		'feature.mjs plays the sound "unexpected", which config/sounds.json does not hold',
	]);
});

it("script readers see the separate deferred graph without counting a shared module twice", (t) => {
	const deferred = "src/demo/deferred.mjs";
	const part = "src/demo/deferred-view.mjs";
	const root = rootWith(t, {
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
		[deferred]:
			'import { count } from "./feature.mjs"; import { view } from "./deferred-view.mjs"; export function startBoardViews() { return view(count()); }',
		[dependency]: "export const count = () => 1;",
		[part]: "export const view = value => String(value);",
	});
	assert.deepEqual(
		browserScriptSourcePaths(root, {
			entry,
			deferred: { entry: deferred, out: "demo/deferred.js" },
		}),
		[dependency, entry, part, deferred],
	);
});

it("script readers refuse a joined manifest without a module entry", (t) => {
	const root = rootWith(t, { [entry]: "export function startPage() {}" });
	assert.throws(
		() => browserScriptSourcePaths(root, { parts: [entry] }),
		/missing module entry/,
	);
});

it("a failed real rebuild keeps the previous browser bundle byte for byte", (t) => {
	const root = rootWith(t, {
		"src/demo/pages/config.mjs": JSON.stringify({
			scripts: { entry, out: "demo/app.js" },
		}),
		"src/demo/pages.json": JSON.stringify({ pages: {}, states: [] }),
		"src/demo/config/keyboard.json": '{"keys":[]}',
		"src/shared/config/keyboard.json": '{"keys":[]}',
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { out.value = count(); }',
		[dependency]: "export function count() { return 3; }",
	});
	copyFixtureFiles(root, [
		"scripts/build/js.mjs",
		"scripts/build/places.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"scripts/build/registered-queries.mjs",
		"scripts/build/page-script.mjs",
		"scripts/build/review-addresses.mjs",
		"scripts/repository/source-files.mjs",
	]);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const run = () =>
		spawnSync(process.execPath, [join(root, "scripts/build/js.mjs"), "demo"], {
			encoding: "utf8",
		});
	const first = run();
	assert.equal(first.status, 0, first.stderr);
	const path = join(root, "dist/demo/app.js");
	const before = readFileSync(path);
	assert.ok(before.length > 0);
	writeFileSync(
		join(root, dependency),
		"export function other() { return 4; }",
	);
	const failed = run();
	assert.equal(failed.status, 1, failed.stderr);
	assert.match(failed.stderr, /No matching export.*count/s);
	assert.deepEqual(readFileSync(path), before);
});
