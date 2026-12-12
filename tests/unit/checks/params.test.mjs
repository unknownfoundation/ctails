// Unit tests of the params check (scripts/check/params.mjs), on made trees. Claims, from its header:
//   1. A site whose script reads each registered parameter by `PARAM.<name>`, with the family's sound part naming its
//      own, ends green on `N registered parameters read, N script parts read, 0 findings`.
//   2. A tree with no registered parameter and no script part ends red with the reason for each unit.
//   3. A parameter a part reads by a name it writes is a finding; so is a `PARAM.<name>` the registry lacks and a
//      registered parameter no part reads.
//   4. A sound part that names no `SOUND_PARAM` is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const CORE = "src/soup/features/core.mjs";
const tree = (changes = {}) =>
	makeTree({
		"src/shared/sound/sound-preference.mjs":
			"// sound\nconst SOUND_PARAM = 'sound';\n",
		"src/soup/pages.json": {
			pages: {
				"soup/index.html": {
					name: "Home",
					is: "the page",
					params: { sound: "audio", find: "a query" },
				},
			},
			states: [],
		},
		"src/soup/pages/config.mjs": { scripts: { entry: CORE } },
		[CORE]: "// core\nconst q = PARAM.find;\n",
		...changes,
	});

describe("params check", () => {
	after(removeTrees);

	it("N158 names the misspelt parameter in its bundled part and keeps the valid read", () => {
		const second = "src/soup/features/search.mjs";
		const run = (parameter) =>
			runCheck(
				"params",
				tree({
					"src/soup/pages/config.mjs": { scripts: { entry: second } },
					[second]: `import "./core.mjs"; export function startPage() { const query = params.get(PARAM.${parameter}); }`,
				}),
			);
		const planted = run("fnd");
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`params: ${second}: reads PARAM.fnd, which src/soup/pages.json does not register`,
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
		const result = runCheck("params", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"params: 2 registered parameters read, 1 script parts read, 0 findings",
		);
	});

	it("ends red, naming a reason for each unit, on a tree with no parameter and no part", () => {
		const result = runCheck("params", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"params: read no registered parameters: no pages.json registers a parameter",
			),
		);
		assert.ok(
			result.lines.includes(
				"params: read no script parts: no pages/config.mjs lists a script part",
			),
		);
	});

	it("finds a parameter a part reads by a name it writes", () => {
		const result = runCheck(
			"params",
			tree({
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
		const result = runCheck(
			"params",
			tree({ [CORE]: "// core\nconst q = PARAM.other;\n" }),
		);
		assert.ok(
			result.lines.includes(
				"params: src/soup/features/core.mjs: reads PARAM.other, which src/soup/pages.json does not register",
			),
		);
		assert.ok(
			result.lines.includes(
				'params: src/soup/pages.json: registers "find", which no part of its script reads',
			),
		);
	});

	it("finds a sound part that names no parameter of its own", () => {
		const result = runCheck(
			"params",
			tree({ "src/shared/sound/sound-preference.mjs": "// sound\n" }),
		);
		assert.ok(
			result.lines.includes(
				"params: src/shared/sound/sound-preference.mjs: holds no SOUND_PARAM, the name of the parameter the family's sound reads",
			),
		);
	});
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls and comments between tokens.
describe("parameter formatting", () => {
	after(removeTrees);
	for (const spelling of ["'find'", '"find"', "`find`"]) {
		it(`refuses a written key and accepts the registered key: ${spelling}`, () => {
			const core = (key) =>
				`export function startPage() { const query = PARAM.find; params /* object */ .get(\n /* argument */ ${key}\n); }`;
			const planted = runCheck("params", tree({ [CORE]: core(spelling) }));
			assert.deepEqual(planted.lines, [
				`params: ${CORE}: reads the parameter "find" by a name it writes; read PARAM.find`,
				"params: 2 registered parameters read, 1 script parts read, 1 finding",
			]);
			assert.equal(
				runCheck("params", tree({ [CORE]: core("PARAM.find") })).code,
				0,
			);
		});
		it(`reads the sound registration from ${spelling}`, () => {
			const sound = spelling.replace("find", "sound");
			const soundFile = "src/shared/sound/sound-preference.mjs";
			const lawful = runCheck(
				"params",
				tree({
					[soundFile]: `const /* protocol */ SOUND_PARAM =\n  ${sound};`,
				}),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
			const planted = runCheck(
				"params",
				tree({
					[soundFile]: `const /* protocol */ SOUND_PARAM =\n  ${spelling};`,
				}),
			);
			assert.equal(planted.code, 1);
			assert.ok(
				planted.lines.includes(
					'params: src/soup/pages.json: registers "sound", which no part of its script reads',
				),
			);
		});
	}
	it("finds an unregistered member despite comments between tokens", () => {
		const plant = runCheck(
			"params",
			tree({
				[CORE]:
					"const query = PARAM.find; const other = PARAM /* member */ .missing;",
			}),
		);
		assert.deepEqual(plant.lines, [
			`params: ${CORE}: reads PARAM.missing, which src/soup/pages.json does not register`,
			"params: 2 registered parameters read, 1 script parts read, 1 finding",
		]);
	});
});
