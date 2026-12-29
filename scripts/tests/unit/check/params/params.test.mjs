import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runParams } from "../../../../check/params/params.mjs";
import {
	buildModuleValues,
	readFixtureScriptPaths,
} from "../../../../shared/testing/fixtures/browser-module-tree.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectParams = (files, { args = [] } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const report = runParams(context, {
		readSettings: buildSettingsReader(context),
		listParts: readFixtureScriptPaths(context),
	});
	return { ...report, last: report.lines.at(-1) };
};

const SOUND = "src/shared/sound/sound-preference.mjs";

const CORE = "src/soup/features/core.mjs";

const buildParameter = (values) => ({ values, readers: [CORE], writers: [] });

const buildTree = (changes = {}) => ({
	[SOUND]: "export function buildSoundPreference({ soundParameter }) {}",
	"src/soup/page-registry.json": {
		pages: {
			"soup/index.html": {
				name: "Home",
				is: "the page",
				params: {
					sound: { ...buildParameter("audio"), readers: [SOUND] },
					find: buildParameter("a query"),
				},
			},
		},
		states: [],
	},
	"src/soup/build/config.mjs": { scripts: { entry: CORE } },
	[CORE]: "// core\nconst q = PARAM.find;\n",
	...changes,
});

describe("params check", () => {
	it("names the misspelt parameter in its bundled part and keeps the valid read", () => {
		const second = "src/soup/features/search.mjs";
		const run = (parameter) =>
			inspectParams(
				buildTree({
					"src/soup/build/config.mjs": { scripts: { entry: second } },
					[second]: `import "./core.mjs"; export function startPage() { const query = params.get(PARAM.${parameter}); }`,
				}),
			);
		const planted = run("fnd");

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`params: ${second}: reads PARAM.fnd, which src/soup/page-registry.mjs does not register`,
			"params: 2 registered parameters read, 2 script parts read, 1 finding",
		]);

		const lawful = run("find");

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"params: 2 registered parameters read, 2 script parts read, 0 findings",
		);
	});

	it("ends green where each registered parameter is read by its name, naming the parameters and parts read", () => {
		const result = inspectParams(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"params: 2 registered parameters read, 1 script parts read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no parameter and no part", () => {
		const result = inspectParams({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"params: read no registered parameters: no page-registry.mjs registers a parameter",
			),
		);
		assert.ok(
			result.lines.includes(
				"params: read no script parts: no build/config.mjs lists a script part",
			),
		);
	});

	it("finds a parameter a part reads by a name it writes", () => {
		const result = inspectParams(
			buildTree({
				[CORE]:
					"export function startPage() { const q = PARAM.find; const z = params.get('find'); }",
			}),
		);

		assert.ok(
			result.lines.includes(
				'params: src/soup/features/core.mjs: reads the parameter "find" by a name it writes; read PARAM.find',
			),
		);
	});

	it("finds a PARAM name the registry lacks and a registered parameter no part reads", () => {
		const result = inspectParams(
			buildTree({ [CORE]: "// core\nconst q = PARAM.other;\n" }),
		);

		assert.ok(
			result.lines.includes(
				"params: src/soup/features/core.mjs: reads PARAM.other, which src/soup/page-registry.mjs does not register",
			),
		);
		assert.ok(
			result.lines.includes(
				'params: src/soup/page-registry.mjs: registers "find", which no part of its script reads',
			),
		);
	});

	it("finds when the shared sound reader has no registered parameter", () => {
		const tree = buildTree();
		tree["src/soup/page-registry.json"].pages[
			"soup/index.html"
		].params.sound.readers = [CORE];
		const result = inspectParams(tree);
		assert.ok(
			result.lines.includes(
				"params: the family sound preference needs one registered parameter name",
			),
		);
	});
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls and comments between tokens.
describe("parameter formatting", () => {
	for (const spelling of ["'find'", '"find"', "`find`"]) {
		it(`refuses a written key and accepts the registered key: ${spelling}`, () => {
			const buildCoreWords = (key) =>
				`export function startPage() { const query = PARAM.find; params /* object */ .get(\n /* argument */ ${key}\n); }`;
			const planted = inspectParams(
				buildTree({ [CORE]: buildCoreWords(spelling) }),
			);

			assert.deepEqual(planted.lines, [
				`params: ${CORE}: reads the parameter "find" by a name it writes; read PARAM.find`,
				"params: 2 registered parameters read, 1 script parts read, 1 finding",
			]);
			assert.equal(
				inspectParams(buildTree({ [CORE]: buildCoreWords("PARAM.find") })).code,
				0,
			);
		});
	}
	it("finds an unregistered member despite comments between tokens", () => {
		const plant = inspectParams(
			buildTree({
				[CORE]:
					"const query = PARAM.find; const other = PARAM /* member */ .missing;",
			}),
		);

		assert.deepEqual(plant.lines, [
			`params: ${CORE}: reads PARAM.missing, which src/soup/page-registry.mjs does not register`,
			"params: 2 registered parameters read, 1 script parts read, 1 finding",
		]);
	});
});

it("params reads the entry closure and diagnoses an unregistered parameter", () => {
	const clean = inspectParams(buildModuleValues(""));

	assert.equal(clean.code, 0, clean.stderr);
	assert.equal(
		clean.last,
		"params: 2 registered parameters read, 4 script parts read, 0 findings",
	);

	const planted = inspectParams(buildModuleValues("params.get(PARAM.other);"));

	assert.equal(planted.code, 1);
	assert.ok(planted.lines.some((line) => line.includes("reads PARAM.other")));
});

it("refuses a local address literal while allowing a web URL with the same query", () => {
	const run = (address) =>
		inspectParams(
			buildTree({
				[CORE]:
					"const key = PARAM.find; const address = " +
					JSON.stringify(address) +
					" + value;",
			}),
		);
	assert.deepEqual(run("index.html?find=").lines, [
		'params: src/soup/features/core.mjs: builds an address with the parameter "find" written in; use PARAM.find',
		"params: 2 registered parameters read, 1 script parts read, 1 finding",
	]);
	assert.equal(run("https://example.test/index.html?find=").code, 0);
});

it("checks written names in address and p parameter calls", () => {
	const result = inspectParams(
		buildTree({
			[CORE]:
				"export const read = () => { const key = PARAM.find; address.has('find'); p.get('find'); };",
		}),
	);
	assert.deepEqual(result.lines, [
		'params: src/soup/features/core.mjs: reads the parameter "find" by a name it writes; read PARAM.find',
		'params: src/soup/features/core.mjs: reads the parameter "find" by a name it writes; read PARAM.find',
		"params: 2 registered parameters read, 1 script parts read, 2 findings",
	]);
});

it("requires every page registry to name the same sound parameter reader", () => {
	const tree = buildTree();
	tree["src/soup/page-registry.json"].pages["soup/index.html"].params.other = {
		values: "audio",
		readers: [SOUND],
		writers: [],
	};
	const result = inspectParams(tree);
	assert.ok(
		result.lines.includes(
			"params: the family sound preference needs one registered parameter name",
		),
	);
	assert.equal(result.code, 1);
	assert.equal(inspectParams(buildTree()).code, 0);
});

it("names the product missing the family sound reader while another product registers it", () => {
	const other = "src/other/features/main.mjs";
	const tree = buildTree({
		"src/other/build/config.mjs": { scripts: { entry: other } },
		[other]: "export const readQuery = () => PARAM.find;",
		"src/other/page-registry.json": {
			pages: {
				"other/index.html": {
					name: "Home",
					is: "the page",
					params: { find: { ...buildParameter("a query"), readers: [other] } },
				},
			},
			states: [],
		},
	});
	const missing = inspectParams(tree);
	assert.equal(missing.code, 1);
	assert.deepEqual(missing.lines, [
		`params: src/other/page-registry.mjs: registers no "sound", which the family's sound reads`,
		"params: 3 registered parameters read, 2 script parts read, 1 finding",
	]);
	tree["src/other/page-registry.json"].pages["other/index.html"].params.sound =
		{
			...buildParameter("audio"),
			readers: [SOUND],
		};
	const lawful = inspectParams(tree);
	assert.equal(lawful.code, 0);
	assert.equal(
		lawful.last,
		"params: 4 registered parameters read, 2 script parts read, 0 findings",
	);
});

it("diagnoses unregistered build query writes and allows the registered key", () => {
	const path = "src/soup/build/review-states/review.mjs";
	const review = (name) =>
		inspectParams(
			buildTree({
				[path]: `const query = new URLSearchParams(); query.append(${JSON.stringify(name)}, "value");`,
			}),
		);
	assert.equal(review("find").code, 0);
	const planted = review("missing");
	assert.equal(planted.code, 1);
	assert.ok(
		planted.lines.some((line) =>
			line.includes(`${path}:1: query parameter "missing" is absent`),
		),
	);
});

it("requires the parameter contract's values, readers and writers", () => {
	const tree = buildTree();
	tree["src/soup/page-registry.json"].pages["soup/index.html"].params.find = {
		...buildParameter("a query"),
		values: undefined,
	};
	const planted = inspectParams(tree);
	assert.equal(planted.code, 1);
	assert.ok(
		planted.lines.some((line) =>
			line.includes('parameter "find" needs values, readers and writers'),
		),
	);
});

for (const [title, declaration, binding] of [
	[
		"reads lower-case parameter keys from a scoped settings projection",
		"params",
		"params",
	],
	[
		"reads the full-word settings alias without taking a shadowing binding for registered parameters",
		"params: parameters",
		"parameters",
	],
]) {
	it(title, () => {
		const read = (key) =>
			inspectParams(
				buildTree({
					[CORE]: `export function startPage(settings) {
				const { ${declaration}, reviewQuery } = settings;
				reviewQuery.get(${binding}.${key});
				function other(${binding}) { return ${binding}.unregistered; }
			}`,
				}),
			);
		assert.equal(read("find").code, 0);
		const planted = read("other");
		assert.equal(planted.code, 1);
		assert.ok(
			planted.lines.includes(
				`params: ${CORE}: reads ${binding}.other, which src/soup/page-registry.mjs does not register`,
			),
		);
		assert.equal(
			planted.lines.some((line) =>
				line.includes(`reads ${binding}.unregistered`),
			),
			false,
		);
	});
}

it("rejects unknown names and values on states and animations of their own page", () => {
	const files = buildTree();
	const registry = files["src/soup/page-registry.json"];
	const page = "soup/index.html";
	const contract = registry.pages[page].params.sound;
	contract.values = { off: "Quiet" };
	registry.states.push({ page, state: "?audio-setting=off" });
	registry.animations = [{ page, state: "?sound=loud" }];
	const result = inspectParams(files);
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some((line) => line.includes("audio-setting")),
		result.lines,
	);
	assert.ok(
		result.lines.some((line) => line.includes("sound=loud")),
		result.lines,
	);
	registry.states[0].state = "?find=";
	registry.animations[0].state = "?sound=off";
	assert.equal(inspectParams(files).code, 0);
});

it("rejects repeated fields and malformed counts on registered addresses", () => {
	const files = buildTree();
	const registry = files["src/soup/page-registry.json"];
	const page = "soup/index.html";
	registry.pages[page].params.find.whole = true;
	for (const state of ["?find=", "?find=-2", "?find=2.3", "?find=1&find=2"]) {
		registry.states = [{ page, state }];
		assert.equal(inspectParams(files).code, 1, state);
	}
	registry.states = [{ page, state: "?find=0" }];
	assert.equal(inspectParams(files).code, 0);
});
