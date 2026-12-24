import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildNumericRuleLine as numericRuleLine,
	runRules,
} from "../../../../check/rules/rules.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const BALLOON_RULE_READ_FAILURE_PATTERN =
	/^rules: 0 rule keys read, 0 rules files read, 1 finding in balloon$/;

const SEATS_HAS_NO_CODE_CONSUMER_PATTERN = /"seats" has no code consumer/;

const inspectRules = (files, { args = [] } = {}) => {
	const report = runRules(buildCheckValues(files, args[0]));
	return { ...report, last: report.lines.at(-1) };
};

const buildTree = (changes = {}) => ({
	"src/soup/config/rules/throw.json": { seats: 4 },
	"src/soup/build/content/rules.mjs":
		"// the rules\nexport const seats = (rules) => rules.seats;\n",
	...changes,
});

it("pairs every configured game with a rules record and refuses either missing side", () => {
	const path = "src/soup/config/site.mjs";
	const run = (game) => inspectRules(buildTree({ [path]: { games: [game] } }));
	assert.deepEqual(run("throw").lines, [
		"rules: 1 rule keys read, 1 rules files read, 0 findings",
	]);
	const result = run("catch");
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"rules: src/soup/config/rules/throw.mjs: no game of config/site.mjs",
		'rules: src/soup: the game "catch" has no config/rules/catch.mjs',
		"rules: 1 rule keys read, 1 rules files read, 2 findings",
	]);
});

it("reads the declared quiz rule and exempts count forms and count-word idioms", () => {
	const rules = "src/balloon/features/quiz/config/quiz-rules.mjs";
	const locale = "src/balloon/locales/rules.mjs";
	const files = {
		[rules]: { mode: "short" },
		"src/balloon/build/content/quiz-rules.mjs":
			"export const mode = (rules) => rules.mode;",
		[locale]: {
			countLabel: "4 choices",
			pick: "The reader picks one.",
			play: "Play two against two.",
		},
	};
	const green = inspectRules(files);
	assert.equal(green.code, 0);
	assert.deepEqual(green.lines, [
		"rules: 1 rule keys read, 1 rules files read, 0 findings",
	]);
	const { [rules]: heldRules, ...missingRules } = files;
	const missing = inspectRules(missingRules);
	assert.equal(missing.code, 1);
	assert.ok(
		missing.lines.includes(
			"rules: src/balloon: has build/content/quiz-rules.mjs and no features/quiz/config/quiz-rules.mjs",
		),
	);
	assert.equal(heldRules.mode, "short");

	const red = inspectRules({
		...files,
		[locale]: { pick: "The reader picks two." },
	});
	assert.equal(red.code, 1);
	assert.deepEqual(red.lines, [
		`rules: ${locale}: rules.pick spells "two"; a rule's value is a slot`,
		"rules: 1 rule keys read, 1 rules files read, 1 finding",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("rules check", () => {
	it("names a site whose rules records have no page reader", () => {
		const result = inspectRules({
			"src/soup/config/rules/throw.json": { seats: 4 },
		});

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(
				"rules: src/soup: has config/rules/ and no build/content/rules.mjs",
			),
			result.lines.join("\n"),
		);
	});

	it("requires a property read when the key appears in a diagnostic", () => {
		const diagnostic = 'throw new Error("No value for rules.seats");';
		const run = (reader) =>
			inspectRules(
				buildTree({
					"src/soup/build/content/rules.mjs": diagnostic,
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
		it(`refuses ${form} as a rule consumer`, () => {
			const result = inspectRules(
				buildTree({
					"src/soup/build/content/rules.mjs": `${prose}\nexport const seats = rules => rules.players;`,
				}),
			);

			assert.equal(result.code, 1, result.stderr || result.lines.join("\n"));
			assert.deepEqual(result.lines, [
				'rules: src/soup/config/rules/throw.json: "seats" has no code consumer',
				"rules: 1 rule keys read, 1 rules files read, 1 finding",
			]);
		});
	}

	it("counts a read inside an interpolation", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/build/content/rules.mjs": `export const line = rules => \`Seats: \${rules?.["seats"]}\`;`,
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
			const result = inspectRules(
				buildTree({ "src/soup/build/content/rules.mjs": reader }),
			);

			assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
			assert.equal(
				result.last,
				"rules: 1 rule keys read, 1 rules files read, 0 findings",
			);
		});
	}

	it("checks Ladder’s height choices and base against the rules words", () => {
		const forestSourceFolder = "src/cloudforest";
		const file = `${forestSourceFolder}/config/rules/ladder.json`;
		const words = {
			ladder: {
				height:
					"Choose {lowHeight}, {middleHeight} or {highHeight} rungs above the base.",
				opening: "Start at the base on rung {base}.",
			},
		};
		const run = (locale) =>
			inspectRules({
				[file]: { heights: [5, 10, 15], base: 0, note: null, mode: "open" },
				[`${forestSourceFolder}/config/rules/ladder.schema.json`]: {
					type: "object",
				},
				[`${forestSourceFolder}/config/rules/notes.txt`]: "About the rules",
				[`${forestSourceFolder}/features/rules/views/rules.mjs`]: "export {};",
				[`${forestSourceFolder}/build/content/rules.mjs`]:
					"export const read = rules => [rules.heights, rules.base, rules.note, rules.mode];",
				[`${forestSourceFolder}/locales/rules.json`]: locale,
			});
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
		const result = inspectRules(
			buildTree({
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

	it("refuses a spelled ordinal in rules and accepts a count slot", () => {
		const path = "src/soup/locales/rules.json";

		for (const ordinal of ["first", "third", "fifteenth"]) {
			const result = inspectRules(
				buildTree({
					[path]: { turn: `Your ${ordinal} card lays a set.` },
				}),
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some((line) => line.includes(`spells "${ordinal}"`)),
			);
		}
		assert.equal(
			inspectRules(buildTree({ [path]: { turn: "Earn {count} cards." } })).code,
			0,
		);
	});

	it("ends green where each key of a rules file is read, naming the keys and files read", () => {
		const result = inspectRules(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"rules: 1 rule keys read, 1 rules files read, 0 findings",
		);
	});

	it("the fallback reads rule files admitted by an ignore pattern in a source copy", () => {
		const path = "src/soup/config/rules";
		const input = {
			".gitignore": "local-[ab].json\n",
			[`${path}/local-a.json`]: { padding: 2 },
		};
		const control = inspectRules(buildTree(input));

		assert.equal(control.code, 0, control.lines.join("\n"));
		assert.equal(
			control.last,
			"rules: 1 rule keys read, 1 rules files read, 0 findings",
		);

		const planted = inspectRules(
			buildTree({ ...input, [`${path}/local-c.json`]: { padding: 2 } }),
		);

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`rules: ${path}/local-c.json: "padding" has no code consumer`,
			"rules: 2 rule keys read, 2 rules files read, 1 finding",
		]);
	});

	it("ends red, naming the reason, on a tree with no rules, and on a run narrowed to a site that has none", () => {
		const empty = inspectRules({ "src/soup/x.mjs": "// x\n" });

		assert.equal(empty.code, 1);
		assert.ok(
			empty.lines.includes(
				"rules: read no rule keys: no app holds a config/rules/ file with a key",
			),
		);

		const narrowed = inspectRules(
			buildTree({ "src/balloon/x.mjs": "// x\n" }),
			{ args: ["balloon"] },
		);

		assert.equal(narrowed.code, 1);
		assert.match(narrowed.last, BALLOON_RULE_READ_FAILURE_PATTERN);
	});

	it("finds a key of a rules file that nothing reads", () => {
		const result = inspectRules(
			buildTree({ "src/soup/config/rules/throw.json": { seats: 4, spare: 9 } }),
		);

		assert.ok(
			result.lines.includes(
				'rules: src/soup/config/rules/throw.json: "spare" has no code consumer',
			),
		);
	});

	it("refuses an unread setting even when a rules document describes it", () => {
		const root = {
			"src/soup/config/rules/throw.json": { spare: 6 },
			"src/soup/build/content/rules.mjs": 'const KEYS = ["spare"];',
			"docs/soup/throw.md": "| `spare` | For the logic |",
		};
		const result = inspectRules(root, { args: ["soup"] });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'rules: src/soup/config/rules/throw.json: "spare" has no code consumer',
			),
		);
	});

	it("requires a property read when the key also appears in a diagnostic", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/build/content/rules.mjs": 'throw new Error("seats");',
			}),
		);

		assert.equal(result.code, 1);
		assert.match(result.lines[0], SEATS_HAS_NO_CODE_CONSUMER_PATTERN);
	});

	it("recognizes a setting consumed by an indexed lookup", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/build/content/rules.mjs":
					'export const seats = rules => rules["seats"];',
			}),
		);

		assert.equal(result.code, 0, result.lines.join("\n"));
	});

	it("finds a file other than the manager that reads config/rules/", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/features/x.js":
					"// x\nconst f = 'config/rules/throw.json';\nconst s = rules.seats;\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				"rules: src/soup/features/x.js: reads config/rules/, which build/content/rules.mjs alone reads",
			),
		);
	});

	const ruleSections = {
		"last-card": [
			{
				heading: "game",
				layout: "paragraphs",
				lines: ["rules.last-card.game"],
			},
		],
	};
	const buildSecondFinding = (path) =>
		`rules: ${path}: a second file of rule-sections.json; its one home is src/soup/config/records/content/rule-sections.mjs`;

	it("passes the one rule-sections.json of an app in its content folder, and a file of a like name beside it", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/config/records/content/rule-sections.mjs": ruleSections,
				"data/soup/review/old-rule-sections.json": ruleSections,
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
			const result = inspectRules(
				buildTree({
					"src/soup/config/records/content/rule-sections.mjs": ruleSections,
					[copy]: ruleSections,
				}),
			);
			assert.equal(result.code, 1, copy);
			assert.deepEqual(result.lines.slice(0, -1), [buildSecondFinding(copy)]);
		}

		const built = inspectRules(
			buildTree({
				"src/soup/config/records/content/rule-sections.mjs": ruleSections,
				"dist/soup/rule-sections.json": ruleSections,
			}),
		);

		assert.equal(built.code, 0, built.lines.join("\n"));
	});

	it("finds the copy as second even where the content folder holds no rule-sections.json", () => {
		const result = inspectRules(
			buildTree({ "data/soup/review/rule-sections.json": ruleSections }),
		);

		assert.equal(result.code, 1);
		assert.deepEqual(result.lines.slice(0, -1), [
			buildSecondFinding("data/soup/review/rule-sections.json"),
		]);
	});

	it("finds a word of the rules that spells a count", () => {
		const result = inspectRules(
			buildTree({
				"src/soup/locales/rules.json": { intro: "Four players sit" },
			}),
		);

		assert.ok(
			result.lines.includes(
				'rules: src/soup/locales/rules.json: rules.intro spells "four"; a rule\'s value is a slot',
			),
		);
	});
});

it("maps a Ladder rule field without taking inherited game or field names", () => {
	assert.equal(numericRuleLine("ladder", "aceWeight"), "ladder.ace");
	assert.equal(numericRuleLine("ladder", "wrongDrawCount"), null);
	assert.equal(numericRuleLine("ladder", "toString"), null);
	assert.equal(numericRuleLine("constructor", "name"), null);
});

it("counts a Last card rule read through the effect-field vocabulary", () => {
	const file = "src/cloudforest/config/rules/last-card.json";
	const reader = "src/cloudforest/build/content/rules.mjs";
	const readField = "LAST_CARD_EFFECT_COUNT_FIELDS[kind];";
	const input = {
		[file]: { queenExtraCount: 1 },
		[reader]: "rules[LAST_CARD_EFFECT_COUNT_FIELDS[kind]];",
	};
	assert.equal(inspectRules(input).code, 0);
	for (const [change, missing] of [
		[{ [file]: { queenExtraCount: 1, unlisted: "unused" } }, "unlisted"],
		[{ [reader]: readField }, "queenExtraCount"],
	]) {
		const refused = inspectRules({ ...input, ...change });
		assert.equal(refused.code, 1);
		assert.equal(
			refused.lines[0],
			`rules: ${file}: "${missing}" has no code consumer`,
		);
	}
});

it("links Flash point values and the quota to the lines that explain them", () => {
	assert.equal(
		numericRuleLine("flash", "pointsByPrintedBand.low"),
		"flash.chooseCard",
	);
	assert.equal(numericRuleLine("flash", "hardPlacesPerBoard"), "flash.board");
	assert.equal(numericRuleLine("flash", "initialScore"), "flash.chooseCard");
	assert.equal(numericRuleLine("flash", "unlisted"), null);
});
