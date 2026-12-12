// The folder check reads a small site through the same entry point that runs every tree check.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ENTRY = fileURLToPath(
	new URL("../../../scripts/check/all.mjs", import.meta.url),
);
const APP = "src/cloudsoup/";
const CROSS_PRODUCT_ROOT = "src/shared/";
const CLEAN_FILES = {
	[APP + "consts/keys.mjs"]: 'export const KEYS = Object.freeze(["Enter"]);',
	[APP + "lib/day.mjs"]:
		'import { time } from "../../shared/lib/time.mjs"; export const day = (now, random) => time(new Date(now)) + random();',
	[APP + "components/reading.mjs"]:
		`import { day } from "../lib/day.mjs"; export const reading = text => \`<p>\${text}</p>\`;`,
	[APP + "features/open.mjs"]:
		'import { reading } from "../components/reading.mjs"; document.body.innerHTML = reading(Date.now());',
	[APP + "build/records.mjs"]:
		'import { readFileSync } from "node:fs"; export const records = path => JSON.parse(readFileSync(path));',
	[CROSS_PRODUCT_ROOT + "lib/time.mjs"]:
		"export const time = date => date.getTime();",
};

const CROSSINGS = [
	...[
		[APP + "shared/bounds.mjs", "window"],
		[APP + "pages/page.mjs", "document"],
		["src/cloudballoon/pages/page.mjs", "document"],
		["src/cloudsunset/pages/page.mjs", "document"],
		...[
			"document-head",
			"document-close",
			"body-opening",
			"foot",
			"masthead",
		].map((name) => [`src/cloudforest/pages/${name}.mjs`, "document"]),
	].map(([file, global]) => [
		`LY.02 ${file} cannot read ${global}`,
		file,
		`export const field = ${global}.title;`,
		global,
	]),
	[
		"LY.02 library reads a browser global",
		APP + "lib/plant.mjs",
		"export const body = document.body;",
		"document",
	],
	[
		"LY.02 library reads directly from the window",
		CROSS_PRODUCT_ROOT + "lib/plant.mjs",
		"export const width = window.innerWidth;",
		"window",
	],
	[
		"LY.02 family library reads the browser window",
		CROSS_PRODUCT_ROOT + "lib/plant.mjs",
		'export const width = globalThis["window"].innerWidth;',
		"window",
	],
	[
		"LY.02 library reads through the browser location",
		APP + "lib/plant.mjs",
		"export const search = location.search;",
		"location",
	],
	[
		"LY.02 library opens a browser store",
		APP + "lib/plant.mjs",
		"export const store = origin.localStorage;",
		"localStorage",
	],
	[
		"LY.02 library calls an injected storage API",
		APP + "lib/plant.mjs",
		"export const value = store.getItem(key);",
		"getItem",
	],
	[
		"LY.02 library reads the date clock",
		APP + "lib/plant.mjs",
		"export const now = Date.now;",
		"Date.now",
	],
	[
		"LY.02 library constructs the current date",
		CROSS_PRODUCT_ROOT + "lib/plant.mjs",
		"export const now = new Date();",
		"Date()",
	],
	[
		"LY.02 library calls Date as a clock",
		APP + "lib/plant.mjs",
		"export const now = Date(0);",
		"Date()",
	],
	[
		"LY.02 library reads the elapsed clock",
		APP + "lib/plant.mjs",
		"export const now = performance.now();",
		"performance",
	],
	[
		"LY.02 library reads random through an optional property",
		APP + "lib/plant.mjs",
		'export const draw = Math?.["random"];',
		"Math.random",
	],
	[
		"LY.02 library takes the random source by destructuring",
		APP + "lib/plant.mjs",
		"export const { random: draw } = Math;",
		"Math.random",
	],
	[
		"LY.02 library reads entropy through crypto",
		APP + "lib/plant.mjs",
		"export const id = crypto.randomUUID();",
		"crypto",
	],
	[
		"LY.02 library reads a browser global in a template slot",
		APP + "lib/plant.mjs",
		`export const text = \`at \${document.title}\`;`,
		"document",
	],
	[
		"LY.02 library imports a feature",
		APP + "lib/plant.mjs",
		'import "../features/open.mjs";',
		"features/open.mjs",
	],
	[
		"LY.02 library re-exports a component",
		APP + "lib/plant.mjs",
		'export { reading } from /* source */ "../components/reading.mjs";',
		"components/reading.mjs",
	],
	[
		"LY.02 library imports a build reader",
		APP + "lib/plant.mjs",
		'import { records }\n  from "../build/records.mjs";',
		"build/records.mjs",
	],
	[
		"LY.02 library reads a Node file",
		APP + "lib/plant.mjs",
		'import { readFileSync } from "node:fs";',
		"node:fs",
	],
	[
		"LY.02 library imports tools outside the domain",
		APP + "lib/plant.mjs",
		'export * from "../../../../scripts/build/words.mjs";',
		"scripts/build/words.mjs",
	],
	[
		"LY.02 component uses session storage",
		APP + "components/plant.mjs",
		'const entered = self["sessionStorage"];',
		"sessionStorage",
	],
	[
		"LY.02 component starts a timer",
		CROSS_PRODUCT_ROOT + "components/plant.mjs",
		"setTimeout(paint, delay);",
		"setTimeout",
	],
	[
		"LY.02 component requests an animation frame",
		APP + "components/plant.mjs",
		"view.ownerDocument.defaultView.requestAnimationFrame(paint);",
		"requestAnimationFrame",
	],
	[
		"LY.02 component imports a feature",
		APP + "components/plant.mjs",
		'import "../features/open.mjs";',
		"features/open.mjs",
	],
	[
		"LY.02 component opens a Node file",
		APP + "components/plant.mjs",
		'import "fs/promises";',
		"fs/promises",
	],
	[
		"LY.02 feature imports a build reader",
		APP + "features/plant.mjs",
		'const reader = import("../build/records.mjs");',
		"build/records.mjs",
	],
	[
		"LY.02 feature cannot use an uncheckable import path",
		APP + "features/plant.mjs",
		"const reader = import(path);",
		"nonliteral module path",
	],
	[
		"LY.02 constants import a dependency",
		APP + "consts/plant.mjs",
		'import "../lib/day.mjs";',
		"lib/day.mjs",
	],
	[
		"LY.02 family constants re-export a dependency",
		CROSS_PRODUCT_ROOT + "consts/plant.mjs",
		'export * as time from "../lib/time.mjs";',
		"lib/time.mjs",
	],
	[
		"LY.02 constants cannot call require",
		APP + "consts/plant.mjs",
		'const keys = require("./keys.mjs");',
		"keys.mjs",
	],
];

function runCheck(t, files, scope = []) {
	const root = mkdtempSync(join(tmpdir(), "site-layers-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const [file, source] of Object.entries(files)) {
		const path = join(root, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, source);
	}
	const result = spawnSync(
		process.execPath,
		[ENTRY, "--check=layers", "--root=" + root, ...scope],
		{ cwd: root, encoding: "utf8" },
	);
	assert.ifError(result.error);
	return result;
}

describe("layers", () => {
	for (const [title, file, source, name] of CROSSINGS) {
		it(title, (t) => {
			const { status, stdout } = runCheck(t, {
				...CLEAN_FILES,
				[file]: source,
			});
			assert.equal(status, 1, stdout);
			assert.ok(stdout.includes(`layers: ${file}:`), stdout);
			assert.ok(stdout.includes(name), stdout);
			assert.match(
				stdout,
				/layers: 7 source files read, 1 finding, 7 source files\n/,
			);
		});
	}

	it("LY.01 LY.02 LY.05 clean modules use their own folders, including a separate build reader", (t) => {
		const { status, stdout } = runCheck(t, {
			...CLEAN_FILES,
			[CROSS_PRODUCT_ROOT + "components/notes.mjs"]:
				'// setTimeout and import "../features/a.mjs" are examples.\n' +
				"/* document and Math.random */\n" +
				"export const notes = `setTimeout, window, ../features/a.mjs`;\n" +
				'export const browserStoreNames = ["localStorage"];\n' +
				'export const text = input => input.replace(/document|window/g, "[");',
		});
		assert.equal(status, 0, stdout);
		assert.match(
			stdout,
			/layers: 7 source files read, 0 findings, 7 source files\n/,
		);
	});

	it("LY.03 an app-scoped run also checks the family it can use", (t) => {
		const { status, stdout } = runCheck(
			t,
			{
				...CLEAN_FILES,
				[CROSS_PRODUCT_ROOT + "lib/plant.mjs"]:
					"export const body = document.body;",
			},
			["cloudsoup"],
		);
		assert.equal(status, 1, stdout);
		assert.match(stdout, /layers: src\/shared\/lib\/plant\.mjs:1:.*document/);
		assert.match(stdout, /layers: 7 source files read, 1 finding in cloudsoup/);
	});

	it("LY.03 an empty input fails with its own finding", (t) => {
		const { status, stdout } = runCheck(t, {});
		assert.equal(status, 1, stdout);
		assert.match(
			stdout,
			/layers: 0 source files read, 1 finding, 0 source files\n/,
		);
	});
});
