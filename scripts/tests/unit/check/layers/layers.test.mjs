import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runLayers } from "../../../../check/layers/layers.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const WHITESPACE_PATTERN = /\s+/;

const LAYER_FINDING_SUMMARY_PATTERN =
	/layers: 7 source files read, 1 finding, 7 source files\n/;

const CLEAN_LAYER_SUMMARY_PATTERN =
	/layers: 7 source files read, 0 findings, 7 source files\n/;

const DOM_LAYER_VIOLATION_PATTERN =
	/layers: src\/shared\/lib\/plant\.mjs:1:.*document/;

const SOUP_LAYER_FINDING_SUMMARY_PATTERN =
	/layers: 7 source files read, 1 finding in cloudsoup/;

const EMPTY_LAYER_INPUT_SUMMARY_PATTERN =
	/layers: 0 source files read, 1 finding, 0 source files\n/;

const inspectLayers = (files, product) => {
	const result = runLayers(
		buildCheckValues(files, product, { includeSourceCounts: true }),
	);
	return { ...result, stderr: "" };
};

const inspectAggregate = (files, scope = []) => {
	const { code, lines } = collectSingleCheck(
		"layers",
		inspectLayers(files, scope[0]),
	);
	return { status: code, stdout: `${lines.join("\n")}\n` };
};

it("keeps a declared page selector within its feature while permitting site composition", () => {
	const home =
		"src/cloudsoup/features/reference/consts/reference-selectors.mjs";
	const owned = "src/cloudsoup/features/reference/reference.mjs";
	const foreign = "src/cloudsoup/features/search/search.mjs";
	const hooks = "src/cloudsoup/features/search/consts/search-hooks.mjs";
	const states = "src/cloudsoup/features/search/consts/search-state-hooks.mjs";
	const shared = "src/cloudsoup/consts/page-selectors.mjs";
	const files = {
		[home]:
			'export const CARD = "#reading-card"; export const DETAIL_ID = "reading-detail";',
		[owned]:
			'import { CARD } from "./consts/reference-selectors.mjs"; export const find = page => page.querySelector(CARD);',
		[shared]: 'export const ROOT = "#main";',
		[hooks]: 'export const FIND_ID = "find";',
		[states]: 'export const LOADING = "loading";',
		"src/cloudsoup/app.mjs":
			'import { CARD } from "./features/reference/consts/reference-selectors.mjs"; export const find = page => page.querySelector(CARD);',
		[foreign]:
			'import {ROOT} from "../../consts/page-selectors.mjs"; export const find = page => page.querySelector(ROOT); export const search = page => page.getElementById("find");',
	};
	assert.equal(inspectLayers(files, "cloudsoup").code, 0);
	const crossing = inspectLayers(
		{
			...files,
			[foreign]: [
				'import { CARD } from "../reference/consts/reference-selectors.mjs";',
				'export const find = page => page.querySelector("#reading-card");',
				'export const detail = page => page.getElementById("reading-detail");',
			].join("\n"),
		},
		"cloudsoup",
	);
	assert.equal(crossing.code, 1);
	assert.deepEqual(crossing.lines.slice(0, -1), [
		`layers: ${foreign}:1: use a feature's selector through site composition: ../reference/consts/reference-selectors.mjs`,
		`layers: ${foreign}:2: #reading-card belongs to src/cloudsoup/features/reference`,
		`layers: ${foreign}:3: #reading-detail belongs to src/cloudsoup/features/reference`,
	]);
	const hookCrossing = inspectLayers(
		{
			...files,
			[owned]: [
				'import { FIND_ID } from "../search/consts/search-hooks.mjs";',
				'import { LOADING } from "../search/consts/search-state-hooks.mjs";',
				'export const search = page => page.getElementById("find");',
			].join("\n"),
		},
		"cloudsoup",
	);
	assert.equal(hookCrossing.code, 1);
	assert.deepEqual(hookCrossing.lines.slice(0, -1), [
		`layers: ${owned}:1: use a feature's selector through site composition: ../search/consts/search-hooks.mjs`,
		`layers: ${owned}:3: #find belongs to src/cloudsoup/features/search`,
	]);
});

it("reads the owned ID in a static compound selector", () => {
	const home = "src/cloudsoup/features/search/consts/search-hooks.mjs";
	const owned = "src/cloudsoup/features/search/managers/search.mjs";
	const foreign = "src/cloudsoup/features/reference/managers/reference.mjs";
	const source = 'export const find = () => findElement("input#find");';
	const files = {
		[home]: 'export const FIND_ID = "find";',
		[owned]: source,
		"src/cloudsoup/app.mjs": source,
		[foreign]:
			"export const other = () => findElement('[data-value=\"#find\"]');",
	};
	assert.equal(inspectLayers(files, "cloudsoup").code, 0);
	const crossing = inspectLayers(
		{
			...files,
			[foreign]: [
				source,
				'export const list = () => findElements("input#find");',
			].join("\n"),
		},
		"cloudsoup",
	);
	assert.equal(crossing.code, 1);
	assert.deepEqual(crossing.lines.slice(0, -1), [
		`layers: ${foreign}:1: #find belongs to src/cloudsoup/features/search`,
		`layers: ${foreign}:2: #find belongs to src/cloudsoup/features/search`,
	]);
});

it("reports malformed selector ownership as unassessed and continues independent boundary checks", () => {
	const selectorFile = "src/cloudsoup/features/search/consts/search-hooks.mjs";
	const foreign = "src/cloudsoup/features/reference/reference.mjs";
	const result = inspectLayers(
		{
			[selectorFile]: "export const FIND_ID = ;",
			[foreign]: 'import { readResults } from "../search/search-adapter.mjs";',
			"src/cloudsoup/features/search/search-adapter.mjs":
				"export const readResults = () => document.querySelector('#results');",
			"src/cloudsoup/lib/plant.mjs": "export const body = document.body;",
			"src/cloudsoup/features/reference/managers/screen.mjs":
				"export const width = window.innerWidth;",
		},
		"cloudsoup",
	);
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes(`cannot parse ${selectorFile}`) &&
				line.includes("selector ownership") &&
				line.includes("selector-home imports") &&
				line.includes("literal selector reads") &&
				line.includes("unassessed"),
		),
		result.lines.join("\n"),
	);
	assert.ok(
		result.lines.includes(
			"layers: src/cloudsoup/lib/plant.mjs:1: lib cannot use document",
		),
	);
	assert.ok(
		result.lines.includes(
			"layers: src/cloudsoup/features/reference/managers/screen.mjs:1: read innerWidth through the family screen adapter",
		),
	);
});

const SOUP_SOURCE_FOLDER = "src/cloudsoup/";

const FAMILY_SOURCE_FOLDER = "src/shared/";

const fileGroups = {
	components: `
		cloudballoon/build/templates/page cloudsoup/build/templates/page
		cloudforest/build/templates/body-opening cloudforest/build/templates/document-close
		cloudforest/build/templates/foot-content cloudforest/build/templates/masthead

		cloudforest/build/review-states/review-cases-page cloudforest/build/templates/render-script-words
		 shared/controls/render-choice-face
		shared/sources/render-source-address
		shared/sources/source-links shared/sources/web-search-config
		shared/sources/render-web-search shared/sources/web-search shared/windows/render-about-body
		shared/windows/credits shared/windows/render-maker-link
		shared/windows/sheet shared/windows/render-notice-host
	`,
	build: `
		cloudforest/build/templates/document-head  cloudforest/build/templates/compose-pages cloudforest/build/content/game-data
		cloudforest/build/review-states/collect-review cloudforest/build/review-states/flash-review
		cloudballoon/build/templates/quiz/verdict-heading
	`,
	consts: `
		shared/markup/link-target

		cloudsoup/consts/record-kinds cloudsoup/consts/views
	`,
	lib: `
		cloudforest/features/rules/rules-navigation
		cloudballoon/features/quiz/adapters/question-parts

		 cloudforest/features/table/managers/play-session


		shared/addresses/addresses
		shared/windows/bundled-credits shared/controls/clock-figure shared/markup/escape
		shared/addresses/read-fragment-id
		shared/sources/source-addresses shared/sources/source-policy shared/adapters/build-seeded-random
	`,
};

const defaultGroups = {
	lib: [
		"engine/probe",
		"features/door/engine/probe",
		"reference/probe",
		"chronology/probe",
	],
	features: [
		"managers/probe",
		"adapters/probe",
		"interaction/probe",
		"sound/probe",
		"other/probe",
		"features/door/open-manager",
	],
	components: [
		"views/probe",
		"styles/probe",
		"features/door/status-view",
		"features/game/views/card",
	],
	consts: [
		"config/probe",
		"consts/game-vocabulary",
		"features/door/consts/config",
	],
};

const checkRoles = (paths, layer) => {
	const members = Object.fromEntries(
		paths.map((path) => [
			path,
			'import "node:fs";\nexport const title = document.title;',
		]),
	);
	const result = inspectLayers(members);
	const findings = paths
		.flatMap((path) => [
			...(layer === "build"
				? []
				: [`layers: ${path}:1: ${layer} cannot import node:fs`]),
			...(["build", "features"].includes(layer) || path.includes("/engine/")
				? []
				: [`layers: ${path}:2: ${layer} cannot use document`]),
		])
		.sort(calculateTextOrder);
	assert.equal(result.code, Number(findings.length > 0));
	assert.deepEqual(result.lines.slice(0, -1), findings);
};

for (const [layer, paths] of Object.entries(fileGroups)) {
	it(`enforces the ${layer} boundary on its declared module exceptions`, () => {
		checkRoles(
			paths
				.trim()
				.split(WHITESPACE_PATTERN)
				.map((path) => `src/${path}.mjs`),
			layer,
		);
	});
}

for (const [layer, paths] of Object.entries(defaultGroups)) {
	it(
		"enforces the " +
			layer +
			" boundary on the matching product folders and filename forms",
		() => {
			checkRoles(
				paths.map((path) => `src/cloudforest/${path}.mjs`),
				layer,
			);
		},
	);
}

it("Balloon area loading has its manager folder boundary", () => {
	checkRoles(
		["src/cloudballoon/features/quiz/managers/load-areas.mjs"],
		"features",
	);
});

it("Balloon service icons and evidence use their folders' default boundaries", () => {
	const paths = [
		["src/cloudballoon/features/quiz/engine/evidence.mjs", "lib"],
		["src/cloudballoon/build/templates/quiz/service-icon.mjs", "build"],
	];
	const plant =
		'import "node:fs";\nexport const title = globalThis.document.title;';
	const result = inspectLayers(
		Object.fromEntries(paths.map(([path]) => [path, plant])),
	);
	assert.deepEqual(
		result.lines.slice(0, -1),
		paths.flatMap(([path, role]) =>
			role === "build"
				? []
				: [
						`layers: ${path}:1: ${role} cannot import node:fs`,
						`layers: ${path}:2: ${role} cannot use document`,
					],
		),
	);
});

it("allows a component to import a repository build helper and the adjacent build component", () => {
	const result = inspectLayers({
		"src/nimbus/components/card.mjs":
			'import "../../../scripts/build/product/product.mjs"; import "../build/helper.mjs";',
	});
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"layers: 1 source files read, 0 findings, 1 source files",
	]);
});

const CLEAN_FILES = {
	[`${SOUP_SOURCE_FOLDER}consts/keys.mjs`]:
		'export const KEYS = Object.freeze(["Enter"]);',
	[`${SOUP_SOURCE_FOLDER}lib/day.mjs`]:
		'import { time } from "../../shared/lib/time.mjs"; export const day = (now, random) => time(new Date(now)) + random();',
	[`${SOUP_SOURCE_FOLDER}components/reading.mjs`]: `import { day } from "../lib/day.mjs"; export const reading = text => \`<p>\${text}</p>\`;`,
	[`${SOUP_SOURCE_FOLDER}features/open.mjs`]:
		'import { reading } from "../components/reading.mjs"; document.body.innerHTML = reading(Date.now());',
	[`${SOUP_SOURCE_FOLDER}build/records.mjs`]:
		'import { readFileSync } from "node:fs"; export const records = path => JSON.parse(readFileSync(path));',
	[`${FAMILY_SOURCE_FOLDER}lib/time.mjs`]:
		"export const time = date => date.getTime();",
};

const CROSSINGS = [
	...[
		[`${SOUP_SOURCE_FOLDER}shared/bounds.mjs`, "window"],
		[`${SOUP_SOURCE_FOLDER}build/templates/page.mjs`, "document"],
		["src/cloudballoon/build/templates/page.mjs", "document"],
		["src/cloudsunset/features/scene/views/hero.mjs", "document"],
		["src/cloudforest/build/templates/foot-content.mjs", "document"],
		...["document-close", "body-opening", "masthead"].map((name) => [
			`src/cloudforest/build/templates/${name}.mjs`,
			"document",
		]),
	].map(([file, global]) => [
		`${file} cannot read ${global}`,
		file,
		`export const field = ${global}.title;`,
		global,
	]),
	[
		"flags a library that reads a browser global",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const body = document.body;",
		"document",
	],
	[
		"flags a library that reads directly from the window",
		`${FAMILY_SOURCE_FOLDER}lib/plant.mjs`,
		"export const width = window.innerWidth;",
		"window",
	],
	[
		"flags a family library that reads the browser window",
		`${FAMILY_SOURCE_FOLDER}lib/plant.mjs`,
		'export const width = globalThis["window"].innerWidth;',
		"window",
	],
	[
		"flags a library that reads through the browser location",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const search = location.search;",
		"location",
	],
	[
		"flags a library that opens a browser store",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const store = origin.localStorage;",
		"localStorage",
	],
	[
		"flags a library that calls an injected storage API",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const value = store.getItem(key);",
		"getItem",
	],
	[
		"flags a library that reads the date clock",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const now = Date.now;",
		"Date.now",
	],
	[
		"flags a library that constructs the current date",
		`${FAMILY_SOURCE_FOLDER}lib/plant.mjs`,
		"export const now = new Date();",
		"Date()",
	],
	[
		"flags a library that calls Date as a clock",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const now = Date(0);",
		"Date()",
	],
	[
		"flags a library that reads the elapsed clock",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const now = performance.now();",
		"performance",
	],
	[
		"flags a library that reads random through an optional property",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'export const draw = Math?.["random"];',
		"Math.random",
	],
	[
		"flags a library that takes the random source by destructuring",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const { random: draw } = Math;",
		"Math.random",
	],
	[
		"flags a library that reads entropy through crypto",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		"export const id = crypto.randomUUID();",
		"crypto",
	],
	[
		"flags a library that reads a browser global in a template slot",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		`export const text = \`at \${document.title}\`;`,
		"document",
	],
	[
		"flags a library that imports a feature",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'import "../features/open.mjs";',
		"features/open.mjs",
	],
	[
		"flags a library that re-exports a component",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'export { reading } from /* source */ "../components/reading.mjs";',
		"components/reading.mjs",
	],
	[
		"flags a library that imports a build reader",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'import { records }\n  from "../build/records.mjs";',
		"build/records.mjs",
	],
	[
		"flags a library that reads a Node file",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'import { readFileSync } from "node:fs";',
		"node:fs",
	],
	[
		"flags a library that imports tools outside the domain",
		`${SOUP_SOURCE_FOLDER}lib/plant.mjs`,
		'export * from "../../../../src/shared/build/words.mjs";',
		"src/shared/build/words.mjs",
	],
	[
		"flags a component that uses session storage",
		`${SOUP_SOURCE_FOLDER}components/plant.mjs`,
		'const entered = self["sessionStorage"];',
		"sessionStorage",
	],
	[
		"flags a component that starts a timer",
		`${FAMILY_SOURCE_FOLDER}components/plant.mjs`,
		"setTimeout(paint, delay);",
		"setTimeout",
	],
	[
		"flags a component that requests an animation frame",
		`${SOUP_SOURCE_FOLDER}components/plant.mjs`,
		"view.ownerDocument.defaultView.requestAnimationFrame(paint);",
		"requestAnimationFrame",
	],
	[
		"flags a component that imports a feature",
		`${SOUP_SOURCE_FOLDER}components/plant.mjs`,
		'import "../features/open.mjs";',
		"features/open.mjs",
	],
	[
		"flags a component that opens a Node file",
		`${SOUP_SOURCE_FOLDER}components/plant.mjs`,
		'import "fs/promises";',
		"fs/promises",
	],
	[
		"flags a feature that imports a build reader",
		`${SOUP_SOURCE_FOLDER}features/plant.mjs`,
		'const reader = import("../build/records.mjs");',
		"build/records.mjs",
	],
	[
		"flags a feature that uses an uncheckable import path",
		`${SOUP_SOURCE_FOLDER}features/plant.mjs`,
		"const reader = import(path);",
		"nonliteral module path",
	],
	[
		"flags a constants file that imports a dependency",
		`${SOUP_SOURCE_FOLDER}consts/plant.mjs`,
		'import "../lib/day.mjs";',
		"lib/day.mjs",
	],
	[
		"flags a family constants file that re-exports a dependency",
		`${FAMILY_SOURCE_FOLDER}consts/plant.mjs`,
		'export * as time from "../lib/time.mjs";',
		"lib/time.mjs",
	],
	[
		"flags a constants file that calls require",
		`${SOUP_SOURCE_FOLDER}consts/plant.mjs`,
		'const keys = require("./keys.mjs");',
		"keys.mjs",
	],
];

describe("layers", () => {
	for (const [title, file, source, name] of CROSSINGS) {
		it(title, () => {
			const { status, stdout } = inspectAggregate({
				...CLEAN_FILES,
				[file]: source,
			});

			assert.equal(status, 1, stdout);
			assert.ok(stdout.includes(`layers: ${file}:`), stdout);
			const finding = stdout
				.split("\n")
				.find((line) => line.startsWith(`layers: ${file}:`));
			assert.ok(
				finding?.slice(`layers: ${file}`.length).includes(name),
				stdout,
			);
			assert.match(stdout, LAYER_FINDING_SUMMARY_PATTERN);
		});
	}

	it("clean modules use their own folders, including a separate build reader", () => {
		const { status, stdout } = inspectAggregate({
			...CLEAN_FILES,
			[`${FAMILY_SOURCE_FOLDER}components/notes.mjs`]:
				'// setTimeout and import "../features/a.mjs" are examples.\n' +
				"/* document and Math.random */\n" +
				"export const notes = `setTimeout, window, ../features/a.mjs`;\n" +
				'export const browserStoreNames = ["localStorage"];\n' +
				'export const text = input => input.replace(/document|window/g, "[");',
		});

		assert.equal(status, 0, stdout);
		assert.match(stdout, CLEAN_LAYER_SUMMARY_PATTERN);
	});

	it("an app-scoped run also checks the family it can use", () => {
		const { status, stdout } = inspectAggregate(
			{
				...CLEAN_FILES,
				[`${FAMILY_SOURCE_FOLDER}lib/plant.mjs`]:
					"export const body = document.body;",
			},
			["cloudsoup"],
		);

		assert.equal(status, 1, stdout);
		assert.match(stdout, DOM_LAYER_VIOLATION_PATTERN);
		assert.match(stdout, SOUP_LAYER_FINDING_SUMMARY_PATTERN);
	});

	it("an empty input fails with its own finding", () => {
		const { status, stdout } = inspectAggregate({});

		assert.equal(status, 1, stdout);
		assert.match(stdout, EMPTY_LAYER_INPUT_SUMMARY_PATTERN);
	});
});

it("checks call imports with options and re-export aliases and ignores import metadata", () => {
	const file = `${SOUP_SOURCE_FOLDER}lib/paths.mjs`;
	const source = [
		"const here = import.meta.url;",
		'const open = () => import("../features/open.mjs", {});',
		'export * as opening from "../features/open.mjs";',
		'export * as timing from "../../shared/lib/time.mjs";',
		'const loader = { import: () => null }; loader.import("../features/open.mjs");',
		'import from from "../features/open.mjs";',
		"const product = amount * from",
		'"node:fs";',
	].join("\n");
	const result = inspectAggregate({ ...CLEAN_FILES, [file]: source });
	const findings = result.stdout.match(
		/layers: src\/cloudsoup\/lib\/paths\.mjs:.*$/gm,
	);

	assert.equal(result.status, 1, result.stdout);
	assert.deepEqual(findings, [
		`layers: ${file}:2: lib cannot import ../features/open.mjs`,
		`layers: ${file}:3: lib cannot import ../features/open.mjs`,
		`layers: ${file}:6: lib cannot import ../features/open.mjs`,
	]);
});

it("reports live bracket members and a second destructured member while permitting local fields", () => {
	const file = `${SOUP_SOURCE_FOLDER}lib/clock.mjs`;
	const source = [
		"const next = { document: false, location: null };",
		"const engine = { document: false }; const off = engine.document;",
		'const harmless = ["getItem"];',
		'const result = store?.["getItem"](key);',
		"const exact = new Date(1);",
		'const { max, "random": draw } = Math;',
		'const route = history?.["replaceState"];',
		"const clock = globalThis.Date.now;",
		'const wrapped = globalThis["Date"]["now"];',
		'const optional = globalThis?.["Date"].now;',
		"const local = record.replaceState; const different = history.extra;",
		"const mapping = { random: 1 }; Math.abs(1);",
		"const { max } = Math;",
		'const storeValue = store["getItem"](key);',
		'const wrappedStore = (store)["getItem"](key);',
		"const suppliedDay = new globalThis.Date(5);",
		"const extract = () => { const selected = ready ? document : fallback; return selected; };",
		"const current = () => { document; };",
	].join("\n");
	const { status, stdout } = inspectAggregate({
		...CLEAN_FILES,
		[file]: source,
	});

	assert.equal(status, 1, stdout);
	assert.deepEqual(
		stdout.split("\n").filter((line) => line.startsWith(`layers: ${file}`)),
		[
			`layers: ${file}:10: lib cannot use Date.now`,
			`layers: ${file}:14: lib cannot use getItem`,
			`layers: ${file}:15: lib cannot use getItem`,
			`layers: ${file}:17: lib cannot use document`,
			`layers: ${file}:18: lib cannot use document`,
			`layers: ${file}:4: lib cannot use getItem`,
			`layers: ${file}:6: lib cannot use Math.random`,
			`layers: ${file}:7: lib cannot use history.replaceState`,
			`layers: ${file}:8: lib cannot use Date.now`,
			`layers: ${file}:9: lib cannot use Date.now`,
		],
	);
});

it("names an import of build code from an extra physical source folder", () => {
	const path = "src/cloudforest/extra/deck.mjs";
	const source = "// A fixture deck.\nexport const DECK = [];\n";
	const run = (contents) =>
		inspectLayers({
			"src/cloudforest/build/deck.mjs": source,
			[path]: contents,
		});
	const red = run('import "../build/deck.mjs";\n');
	const green = run(source);

	assert.equal(red.code, 1, red.stderr);
	assert.ok(
		red.lines.some(
			(line) =>
				line.includes(path) &&
				line.includes("features cannot import ../build/deck.mjs"),
		),
		red.lines.join("\n"),
	);
	assert.equal(green.code, 0, green.stderr);
});
