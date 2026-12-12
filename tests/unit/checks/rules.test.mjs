// Unit tests of the rules check (scripts/check/rules.mjs), on made trees. Claims, from its header:
//   1. An app whose rules file keys are each read by its code, and read only by its rules manager, ends green on `N rule keys
//      read, N rules files read, 0 findings`.
//   2. A tree with no config/rules/ ends red with the reason, a run narrowed to a site with no rules included.
//   3. A key of a rules file that nothing reads, and a file of src/ other than the manager that reads config/rules/, are
//      findings.
//   4. A word of the rules that holds a figure is a finding.
//   5. An app's rule sections stand in one file, content/rule-sections.json; a file of that name under any other folder
//      of the app is a finding that names the one home, and a file of a like name is not.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

initializePageInputs();

const tree = (changes = {}) =>
	makeTree({
		"src/soup/config/rules/throw.json": { seats: 4 },
		"src/soup/pages/rules.mjs":
			"// the rules\nexport const seats = (rules) => rules.seats;\n",
		...changes,
	});

describe("rules check", () => {
	after(removeTrees);

	it("N161 requires a property read when the key appears in a diagnostic", () => {
		const diagnostic = 'throw new Error("No value for rules.seats");';
		const run = (reader) =>
			runCheck(
				"rules",
				tree({
					"src/soup/pages/rules.mjs": diagnostic,
					"src/soup/features/game.js": reader,
				}),
			);
		const planted = run("export const seats = rules => rules.players;");
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			'rules: src/soup/config/rules/throw.json: "seats" has no code consumer',
			"rules: 1 rule keys read, 1 rules files read, 1 finding",
		]);
		const lawful = run("export const seats = rules => rules.seats;");
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"rules: 1 rule keys read, 1 rules files read, 0 findings",
		);
	});

	for (const [form, prose] of [
		[
			"a later diagnostic argument",
			'console.error("Invalid table", "Missing rules.seats");',
		],
		[
			"a diagnostic stored in a variable",
			'const message = "Missing rules.seats"; console.error(message);',
		],
		[
			"an ordinary string",
			'const example = "rules.seats or rules[\\"seats\\"]";',
		],
		["the prose of a template literal", "const example = `rules.seats`;"],
		["a regular expression", "const pattern = /rules.seats/;"],
	]) {
		it(`N161 refuses ${form} as a rule consumer`, () => {
			const result = runCheck(
				"rules",
				tree({
					"src/soup/pages/rules.mjs": `${prose}\nexport const seats = rules => rules.players;`,
				}),
			);
			assert.equal(result.code, 1, result.stderr || result.lines.join("\n"));
			assert.deepEqual(result.lines, [
				'rules: src/soup/config/rules/throw.json: "seats" has no code consumer',
				"rules: 1 rule keys read, 1 rules files read, 1 finding",
			]);
		});
	}

	it("N161 counts a read inside an interpolation", () => {
		const result = runCheck(
			"rules",
			tree({
				"src/soup/pages/rules.mjs": `export const line = rules => \`Seats: \${rules?.["seats"]}\`;`,
			}),
		);
		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"rules: 1 rule keys read, 1 rules files read, 0 findings",
		);
	});

	for (const [position, reader] of [
		[
			"before",
			'const seats = rules["seats"]; console.info("The seat rule was read");',
		],
		[
			"after",
			'const seats = warn("Seat selection is missing")["seats"];\nfunction warn(message) { return rules; }',
		],
	]) {
		it(`preserves indexed rule reads ${position} a diagnostic literal`, () => {
			const result = runCheck(
				"rules",
				tree({ "src/soup/pages/rules.mjs": reader }),
			);
			assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
			assert.equal(
				result.last,
				"rules: 1 rule keys read, 1 rules files read, 0 findings",
			);
		});
	}

	it("checks Ladder’s height choices and base against the rules words", () => {
		const app = "src/cloudforest";
		const file = app + "/config/rules/ladder.json";
		const words = {
			ladder: {
				height:
					"Choose {lowHeight}, {middleHeight} or {highHeight} rungs above the base.",
				opening: "Start at the base on rung {base}.",
			},
		};
		const run = (locale) =>
			runCheck(
				"rules",
				makeTree({
					[file]: { heights: [5, 10, 15], base: 0, note: null, mode: "open" },
					[app + "/config/rules/ladder.schema.json"]: { type: "object" },
					[app + "/config/rules/notes.txt"]: "About the rules",
					[app + "/pages/rules.mjs"]:
						"export const read = rules => [rules.heights, rules.base, rules.note, rules.mode];",
					[app + "/locales/rules.json"]: locale,
				}),
			);
		const lawful = run(words);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"rules: 4 rule keys read, 1 rules files read, 0 findings",
		);

		const planted = run({ ladder: { ...words.ladder, height: null } });
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`rules: ${file}: "heights[]" has no rules mapping`,
			"rules: 4 rule keys read, 1 rules files read, 1 finding",
		]);
	});

	it("reads nested rule words, skipping null values beside them", () => {
		const result = runCheck(
			"rules",
			tree({
				"src/soup/locales/rules.json": {
					nullLine: null,
					intro: { ready: "Place 3 cards" },
				},
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"rules: src/soup/locales/rules.json: rules.intro.ready holds a figure; a rule's value is a slot",
			"rules: 1 rule keys read, 1 rules files read, 1 finding",
		]);
	});

	it("requires compact sections in the Forest rules sheet", () => {
		const result = runCheck(
			"rules",
			makeTree({
				"src/cloudforest/config/rules/ladder.json": { mode: "open" },
				"src/cloudforest/pages/rules.mjs":
					"export const mode = rules => rules.mode;",
				"src/cloudforest/locales/rules.json": { sheet: {} },
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"rules: locales/rules.json#sheet: the rules use compact sections only",
			"rules: 1 rule keys read, 1 rules files read, 1 finding",
		]);
	});

	it("refuses a spelled ordinal in rules and accepts a count slot", () => {
		const path = "src/soup/locales/rules.json";
		for (const ordinal of ["first", "third", "fifteenth"]) {
			const result = runCheck(
				"rules",
				tree({ [path]: { turn: "Your " + ordinal + " card lays a set." } }),
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some((line) => line.includes('spells "' + ordinal + '"')),
			);
		}
		assert.equal(
			runCheck("rules", tree({ [path]: { turn: "Earn {count} cards." } })).code,
			0,
		);
	});

	it("ends green where each key of a rules file is read, naming the keys and files read", () => {
		const result = runCheck("rules", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"rules: 1 rule keys read, 1 rules files read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree with no rules, and on a run narrowed to a site that has none", () => {
		const empty = runCheck("rules", makeTree({ "src/soup/x.mjs": "// x\n" }));
		assert.equal(empty.code, 1);
		assert.ok(
			empty.lines.includes(
				"rules: read no rule keys: no app holds a config/rules/ file with a key",
			),
		);
		const narrowed = runCheck(
			"rules",
			tree({ "src/balloon/x.mjs": "// x\n" }),
			["balloon"],
		);
		assert.equal(narrowed.code, 1);
		assert.match(
			narrowed.last,
			/^rules: 0 rule keys read, 0 rules files read, 1 finding in balloon$/,
		);
	});

	it("finds a key of a rules file that nothing reads", () => {
		const result = runCheck(
			"rules",
			tree({ "src/soup/config/rules/throw.json": { seats: 4, spare: 9 } }),
		);
		assert.ok(
			result.lines.includes(
				'rules: src/soup/config/rules/throw.json: "spare" has no code consumer',
			),
		);
	});

	it("refuses an unread setting even when the guide describes it", () => {
		const root = makeTree({
			"src/soup/config/rules/throw.json": { spare: 6 },
			"src/soup/pages/rules.mjs": 'const KEYS = ["spare"];',
			"docs/soup/config.md": "| `spare` | For the logic |",
		});
		const result = runCheck("rules", root, ["soup"]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'rules: src/soup/config/rules/throw.json: "spare" has no code consumer',
			),
		);
	});

	it("requires a property read when the key also appears in a diagnostic", () => {
		const result = runCheck(
			"rules",
			tree({ "src/soup/pages/rules.mjs": 'throw new Error("seats");' }),
		);
		assert.equal(result.code, 1);
		assert.match(result.lines[0], /"seats" has no code consumer/);
	});

	it("recognizes a setting consumed by an indexed lookup", () => {
		const result = runCheck(
			"rules",
			tree({
				"src/soup/pages/rules.mjs":
					'export const seats = rules => rules["seats"];',
			}),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("finds a file other than the manager that reads config/rules/", () => {
		const result = runCheck(
			"rules",
			tree({
				"src/soup/features/x.js":
					"// x\nconst f = 'config/rules/throw.json';\nconst s = rules.seats;\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				"rules: src/soup/features/x.js: reads config/rules/, which pages/rules.mjs alone reads",
			),
		);
	});

	const SECTIONS = {
		"last-card": [
			{
				heading: "game",
				layout: "paragraphs",
				lines: ["rules.last-card.game"],
			},
		],
	};
	const secondFinding = (path) =>
		`rules: ${path}: a second file of rule-sections.json; its one home is data/soup/content/rule-sections.json`;

	it("passes the one rule-sections.json of an app in its content folder, and a file of a like name beside it", () => {
		const result = runCheck(
			"rules",
			tree({
				"data/soup/content/rule-sections.json": SECTIONS,
				"data/soup/review/old-rule-sections.json": SECTIONS,
				"data/soup/review/rule-sections.json.bak": "[]",
			}),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("finds a second rule-sections.json under any other folder of the app, and none in its built output", () => {
		for (const copy of [
			"data/soup/review/rule-sections.json",
			"src/soup/config/rule-sections.json",
			"src/soup/rule-sections.json",
		]) {
			const result = runCheck(
				"rules",
				tree({
					"data/soup/content/rule-sections.json": SECTIONS,
					[copy]: SECTIONS,
				}),
			);
			assert.equal(result.code, 1, copy);
			assert.deepEqual(result.lines.slice(0, -1), [secondFinding(copy)]);
		}
		const built = runCheck(
			"rules",
			tree({
				"data/soup/content/rule-sections.json": SECTIONS,
				"dist/soup/rule-sections.json": SECTIONS,
			}),
		);
		assert.equal(built.code, 0, built.lines.join("\n"));
	});

	it("finds the copy as second even where the content folder holds no rule-sections.json", () => {
		const result = runCheck(
			"rules",
			tree({ "data/soup/review/rule-sections.json": SECTIONS }),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines.slice(0, -1), [
			secondFinding("data/soup/review/rule-sections.json"),
		]);
	});

	it("finds a word of the rules that holds a figure", () => {
		const result = runCheck(
			"rules",
			tree({ "src/soup/locales/rules.json": { intro: "Four players sit" } }),
		);
		assert.ok(
			result.lines.includes(
				'rules: src/soup/locales/rules.json: rules.intro spells "four"; a rule\'s value is a slot',
			),
		);
	});
});
