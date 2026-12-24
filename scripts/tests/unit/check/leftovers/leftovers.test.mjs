import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { runLeftovers } from "../../../../check/leftovers/leftovers.mjs";
import {
	INERT_INLINE_NOTE,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectLeftovers = (files, { args = [], aggregate = false } = {}) => {
	let report;
	assert.doesNotThrow(() => {
		report = runLeftovers(
			buildCheckValues(files, aggregate ? undefined : args[0]),
		);
	});
	assert.ok(report);
	if (!aggregate) return { ...report, last: report.lines.at(-1) };

	return collectSingleCheck("leftovers", report);
};

const buildTree = (script = "// x\nconst run = () => 1;\n") => ({
	"src/soup/config/records/content/areas.mjs": [
		{ name: "Hello world", tag: "ab" },
	],
	"src/soup/x.mjs": script,
});

it("keeps checking free text beside the Forest layout's machine values", () => {
	const layout = "src/cloudforest/config/table-layout/";
	const result = inspectLeftovers({
		[`${layout}table.mjs`]:
			'export default {screenClasses: {phone: {arrangement: "stacked", label: "Table caption"}}};',
		[`${layout}flash.mjs`]:
			'export default {middle: "board", label: "Board caption"};',
		"src/cloudforest/paint.mjs":
			'show("board", "stacked", "Table caption", "Board caption");',
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines.slice(0, -1), [
		'leftovers: src/cloudforest/paint.mjs: "Board caption" is held in the app\'s data',
		'leftovers: src/cloudforest/paint.mjs: "Table caption" is held in the app\'s data',
	]);
});

it("finds values from the three source folders and reports each repeated value once", () => {
	const result = inspectLeftovers({
		"src/soup/locales/menu.json": { title: "Menu title" },
		"src/soup/config/labels.json": { title: "Configured label" },
		"src/shared/locales/menu.json": { title: "Family label" },
		"src/soup/x.mjs":
			'show("Menu title", "Configured label", "Family label", "Menu title");',
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		'leftovers: src/soup/x.mjs: "Configured label" is held in the app\'s data',
		'leftovers: src/soup/x.mjs: "Family label" is held in the app\'s data',
		'leftovers: src/soup/x.mjs: "Menu title" is held in the app\'s data',
		"leftovers: 1 source files read, 1 apps read, 3 findings",
	]);
});

it("keeps type names, notes, short literals and values declared only for readers outside the check", () => {
	const result = inspectLeftovers({
		"src/soup/config/records/content/areas.mjs": {
			visible: "Actual title",
			type: "object",
			tag: "four",
			note: "Record note",
			$comment: "Schema comment",
		},
		"src/soup/config/labels.schema.json": { value: "Schema value" },
		"src/soup/config/keyboard.json": { action: "Key action" },
		"src/soup/x.mjs":
			'show("object", "four", "Record note", "Schema comment", "Schema value", "Key action");',
	});
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"leftovers: 1 source files read, 1 apps read, 0 findings",
	]);
});

it("ignores a copied phrase outside code and skips a source module that is a record", () => {
	const source = "show('Hello world');";
	const result = inspectLeftovers({
		"src/soup/config/records/content/areas.mjs": [{ name: "Hello world" }],
		"src/soup/features/notes.md": source,
		"src/soup/features/slots.mjs": 'export default { name: "Hello world" };',
	});

	assert.equal(result.code, 0, result.stderr);
	assert.equal(
		result.last,
		"leftovers: 1 source files read, 1 apps read, 0 findings",
	);
});

const checkPartialAttributeExemption = () => {
	const copiedValues = [
		'leftovers: src/soup/components/caption.html: "Hello world" is held in the app\'s data',
	];
	const prose = "<p>What's next?</p>";

	for (const [claim, attribute, faults, before = "", quote = '"'] of [
		["exempts the mixed-case class attribute", "ClAsS", []],
		[
			"still finds the copied value in another attribute",
			"DATA-LABEL",
			copiedValues,
		],
		["finds a copied value in data-class", "data-class", copiedValues],
		["finds a copied value in DATA-CLASS", "DATA-CLASS", copiedValues],
		[
			"finds a copied value in data-class after a short id",
			'id="x" data-class',
			copiedValues,
		],
		[
			"finds a copied value in DATA-CLASS after a short ID",
			'ID="x" DATA-CLASS',
			copiedValues,
		],
		["exempts CLASS after a short id", 'id="x" CLASS', []],
		["exempts class after a short ID", 'ID="x" class', []],
		[
			"finds a copied single-quoted data-class after an apostrophe in prose",
			"data-class",
			copiedValues,
			prose,
			"'",
		],
		[
			"finds a copied single-quoted DATA-CLASS after an apostrophe in prose",
			"DATA-CLASS",
			copiedValues,
			prose,
			"'",
		],
		[
			"finds a copied double-quoted data-class after an apostrophe in prose",
			"data-class",
			copiedValues,
			prose,
		],
		[
			"exempts a single-quoted CLASS after an apostrophe in prose",
			"CLASS",
			[],
			prose,
			"'",
		],
	]) {
		it(claim, () => {
			const result = inspectLeftovers({
				"src/soup/config/records/content/areas.mjs": [{ name: "Hello world" }],
				"src/soup/components/caption.html": `${before}<p ${attribute}=${quote}Hello world${quote}>Title</p>`,
			});

			assert.deepEqual(result.lines, [
				...faults,
				`leftovers: 1 source files read, 1 apps read, ${faults.length ? "1 finding" : "0 findings"}`,
			]);
			assert.equal(result.code, faults.length, result.stderr);
		});
	}
};

const copied = `leftovers: src/soup/x.mjs: "Hello world" is held in the app's data`;

const namedTableCases = [
	[
		"exempts a named lowercase literal table",
		"const greetings = [{ text: 'Hello world' }];",
		[],
	],
	[
		"refuses a computed value inside a named lowercase table",
		"const greetings = [{ text: read('Hello world') }];",
		[copied],
	],
	["refuses an unnamed table", "show([{ text: 'Hello world' }]);", [copied]],
];

describe("leftovers check", () => {
	it("ends green where the code writes no string of the data, naming the files and apps read", () => {
		const result = inspectLeftovers(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"leftovers: 1 source files read, 1 apps read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no app holds a string of its own data", () => {
		const result = inspectLeftovers({ "src/soup/x.mjs": "// x\n" });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"leftovers: read no source files: no script or template under an app that holds data strings",
			),
		);
	});

	it("finds a string the content holds, written in a script", () => {
		const result = inspectLeftovers(
			buildTree("// x\nconst shown = 'Hello world';\n"),
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'leftovers: src/soup/x.mjs: "Hello world" is held in the app\'s data',
			),
		);
	});

	const comment = "// The content spells this 'Hello world'.\n";

	for (const [entry, check, args, scope] of [
		["default dispatcher", "all", ["--check=leftovers"], ""],
		["scoped leaf", "leftovers", ["soup"], " in soup"],
	]) {
		for (const [form, script, faults] of [
			[
				"refuses a copied phrase in a live template expression",
				`${comment}const shown = \`<p>\${'Hello world'}</p>\`;\n`,
				[copied],
			],
			[
				"ignores a copied phrase in a comment",
				`${comment}const shown = \`<p>\${title}</p>\`;\n`,
				[],
			],
			[
				"exempts a single-line uppercase constant",
				`const GREETING = \`<p>\${'Hello world'}</p>\`;\n`,
				[],
			],
			[
				"exempts a multiline uppercase constant",
				`const GREETING =\n  \`<p>\${'Hello world'}</p>\`;\n`,
				[],
			],
			[
				"refuses a multiline lowercase initializer",
				`const greeting =\n  \`<p>\${'Hello world'}</p>\`;\n`,
				[copied],
			],
			...namedTableCases,
			[
				"refuses a phrase after a semicolon-free constant",
				"const CONTRACT = 'Hello world'\nshow('Hello world')\n",
				[copied],
			],
			[
				"refuses a phrase after a constant on the same line",
				"const CONTRACT = 'Hello world'; show('Hello world');\n",
				[copied],
			],
			[
				"refuses a copied phrase written as an ordinary literal",
				"show('Hello world');",
				[copied],
			],
			[
				"keeps a class attribute containing a copied phrase",
				'show(`<p class="Hello world">Title</p>`);',
				[],
			],
		]) {
			it(`${form} through the ${entry}`, () => {
				const result = inspectLeftovers(buildTree(script), {
					args,
					aggregate: check === "all",
				});

				assert.deepEqual(
					result.lines.filter((line) => line.startsWith("leftovers: src/")),
					faults,
				);
				assert.equal(
					result.code,
					faults.length,
					result.stderr || result.lines.join("\n"),
				);

				const count = faults.length ? "1 finding" : "0 findings";

				assert.ok(
					result.lines.includes(
						`leftovers: 1 source files read, 1 apps read, ${count}${scope}`,
					),
				);
			});
		}
	}

	it("keeps a class attribute in an HTML partial", () => {
		const result = inspectLeftovers({
			"src/soup/config/records/content/areas.mjs": [{ name: "Hello world" }],
			"src/soup/components/caption.html": '<p class="Hello world">Title</p>',
		});

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"leftovers: 1 source files read, 1 apps read, 0 findings",
		);
	});

	checkPartialAttributeExemption();
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls, comments between tokens.
describe("literal formatting", () => {
	for (const spelling of ["'Hello world'", '"Hello world"', "`Hello world`"]) {
		it(`finds an ordinary copied literal: ${spelling}`, () => {
			const plant = inspectLeftovers(
				buildTree(`show /* phrase */ (\n   ${spelling}\n);`),
			);

			assert.deepEqual(plant.lines, [
				'leftovers: src/soup/x.mjs: "Hello world" is held in the app\'s data',
				"leftovers: 1 source files read, 1 apps read, 1 finding",
			]);

			const lawful = inspectLeftovers(
				buildTree(
					`const /* contract */ GREETING =\n  ${spelling};\nshow(GREETING);`,
				),
			);

			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
});

it("the raw HTML literals in the leftovers check retains its observation beside inert prose", () => {
	const verify = (note, attributes) => {
		const result = inspectLeftovers({
			"src/soup/config/records/content/areas.mjs": [{ name: "Hello world" }],
			"src/soup/components/caption.html": `${note}<script${attributes}>Hello world</script>`,
		});

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			'leftovers: src/soup/components/caption.html: "Hello world" is held in the app\'s data',
			"leftovers: 1 source files read, 1 apps read, 1 finding",
		]);
	};
	verify("", "");
	for (const { attributes } of listScriptAttributes())
		verify(INERT_INLINE_NOTE, attributes);
});
