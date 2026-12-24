// Planted pages exercise the local text check against the records and locale words it receives.
import {
	inspectTextMarkings as inspect,
	soupRow,
	buildTreeWithRecords,
} from "../../../../shared/testing/fixtures/text-marking-values.mjs";

import { BUILT_EVIDENCE } from "../../../../check/built-evidence/settings.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { resolvePartMarkup } from "../../../../check/built-evidence/read-parts.mjs";

const PART_TEXT_FINDING_SUMMARY_PATTERN =
	/1 pages read, 2 parts read, 4 text nodes read, 1 marked elements read, 0 computed dates read, 1 finding$/;

const ONE_PART_TEXT_FINDING_PATTERN =
	/1 pages read, 1 parts read, 2 text nodes read, .*1 finding$/;

const DATA_FIELD_CLOUDSOUP_AREAS_STORAGE_JSON_NAME_PATTERN =
	/data-field="cloudsoup\/areas\/storage\.json#name".*Storage/;

const AN_AUTHORED_QUESTION_PATTERN = /An authored question/;

const INVALID_QUIZ_AREA_STORAGE_PATTERN = /Invalid quiz area storage/;

const TRAILING_1_FINDING_IN_CLOUDSOUP_PATTERN = /1 finding in cloudsoup$/;

const TRAILING_0_FINDINGS_IN_CLOUDSOUP_PATTERN = /0 findings in cloudsoup$/;

const TWO_PART_TEXT_FINDINGS_PATTERN =
	/1 pages read, 1 parts read, 2 text nodes read, .*2 findings$/;

const FOREST_PART_FINDINGS_PATTERN =
	/1 pages read, 2 parts read, 2 text nodes read, .*4 findings in cloudforest$/;

it("accepts an answer index with distinct Forest IDs and names malformed or repeated IDs", () => {
	const read = (index) =>
		resolvePartMarkup(
			{
				site: "cloudforest",
				name: "answer-index",
				content: gzipSync(JSON.stringify(index)).toString("base64"),
			},
			BUILT_EVIDENCE.products,
		);
	assert.deepEqual(read({ storage: ["example/definition-1#recall"] }), []);
	for (const index of [
		{},
		{ "Wrong Area": ["example/definition-1#recall"] },
		{ storage: ["unqualified"] },
		{ storage: [] },
	]) {
		assert.throws(() => read(index), {
			message: "invalid Forest answer index",
		});
	}
	assert.throws(
		() =>
			read({
				storage: ["example/definition-1#recall"],
				compute: ["example/definition-1#recall"],
			}),
		{ message: "invalid Forest answer index: duplicate card ID" },
	);
});

it("names an empty or malformed Forest review position before reading embedded markup", () => {
	const read = (positions) =>
		resolvePartMarkup(
			{
				site: "cloudforest",
				name: "review-flash",
				content: {
					fields: { game: ["flash"], phase: ["turn"], revision: [0] },
					positions,
					html: "<p>Example</p>",
				},
			},
			BUILT_EVIDENCE.products,
		);
	assert.deepEqual(read({ first: { game: 0, phase: 0, revision: 0 } }), [
		{ at: "html", html: "<p>Example</p>" },
	]);
	assert.throws(() => read({}), { message: "review holds no positions" });
	assert.throws(() => read({ first: { game: 0, phase: 0 } }), {
		message: "review position lacks a game, phase or revision",
	});
	assert.throws(() => read({ first: { game: 0, phase: 0, revision: 1 } }), {
		message: "review position has no revision at index 1",
	});
});

it("keeps search index area names, cards and uncovered records at their markup addresses", () => {
	const fragments = resolvePartMarkup(
		{
			site: "cloudsoup",
			name: "search-index",
			content: {
				areas: [
					{
						name: { text: "Storage", ref: "cloudsoup/areas/storage.json#name" },
						cards: [{ html: "<a>Card</a>" }],
					},
				],
				uncovered: [{ html: "<a>Retired</a>" }],
			},
		},
		BUILT_EVIDENCE.products,
	);
	assert.deepEqual(
		fragments.map(({ at }) => at),
		["areas[0].name", "areas[0].cards[0]", "uncovered[0]"],
	);
	assert.match(
		fragments[0].html,
		DATA_FIELD_CLOUDSOUP_AREAS_STORAGE_JSON_NAME_PATTERN,
	);
	assert.equal(fragments[1].html, "<a>Card</a>");
	assert.equal(fragments[2].html, "<a>Retired</a>");
});

describe("texts judge", () => {
	it("renders only question and answer text from a packed quiz area", () => {
		const area = {
			id: "storage",
			areaName: { name: "Storage", field: "area" },
			groups: { bulk: { area: "storage", name: "Bulk", field: "group" } },
			questions: [
				{
					id: "q",
					kind: "what",
					family: "decode",
					ask: "An authored question",
					choices: [],
					services: [],
					thread: [],
				},
			],
			services: {},
		};
		const parts = resolvePartMarkup(
			{
				site: "cloudballoon",
				name: "storage",
				content: gzipSync(JSON.stringify(area)).toString("base64"),
				context: { readWord: () => "What" },
			},
			BUILT_EVIDENCE.products,
		);

		assert.deepEqual(
			parts.map(({ at }) => at),
			["q"],
		);
		assert.match(parts[0].html, AN_AUTHORED_QUESTION_PATTERN);
	});

	it("rejects a packed quiz area whose groups were removed", () => {
		const area = {
			id: "storage",
			areaName: { name: "Storage", field: "area" },
			groups: {},
			questions: [
				{
					id: "q",
					kind: "what",
					family: "decode",
					ask: "An authored question",
					choices: [],
					services: [],
					thread: [],
				},
			],
			services: {},
		};
		const buildMarkedMarkup = (record) =>
			resolvePartMarkup(
				{
					site: "cloudballoon",
					name: "storage",
					content: gzipSync(JSON.stringify(record)).toString("base64"),
					context: { readWord: () => "What" },
				},
				BUILT_EVIDENCE.products,
			);

		assert.equal(buildMarkedMarkup(area)[0].at, "q");
		assert.throws(
			() => buildMarkedMarkup({ ...area, groups: undefined }),
			INVALID_QUIZ_AREA_STORAGE_PATTERN,
		);
	});
});

const checkConditionTexts = (result, reference, want) => {
	assert.equal(result.code, want ? 1 : 0, result.lines.join("\n"));
	assert.match(
		result.last,
		want
			? new RegExp(TRAILING_1_FINDING_IN_CLOUDSOUP_PATTERN)
			: new RegExp(TRAILING_0_FINDINGS_IN_CLOUDSOUP_PATTERN),
	);
	if (want)
		assert.ok(
			result.lines.some(
				(line) =>
					line.includes(`${reference}.condition`) && line.includes(want),
			),
			result.lines.join("\n"),
		);
};

it("finds a fixture word in a built part and names each declared part missing from dist", () => {
	const files = ["rows", "absent"].map((name) => ({
		name,
		source: `input/${name}.js`,
	}));
	const root = buildTreeWithRecords(
		'<b data-label="a.b">Title</b>',
		undefined,
		{
			"scripts/check/texts/settings.mjs": [],
			"src/cloudsoup/build/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/rows.js":
				'window.CTales.parts.register("rows", {cards:[{html:"<p>Fixture word</p>"}]});',
			"input/absent.js":
				'window.CTales.parts.register("absent", "<p>Source only</p>");',
		},
	);
	const result = inspect(root);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes("later/rows.js") &&
				line.includes('the text "Fixture word" lies in no element marked'),
		),
	);
	assert.ok(
		result.lines.some(
			(line) => line.includes("NOREAD") && line.includes("later/absent.js"),
		),
	);
	assert.match(result.last, TWO_PART_TEXT_FINDINGS_PATTERN);
});

it("allows a separator in every record of its listed part and flags the same separator in another part", () => {
	const files = ["rows", "other"].map((name) => ({
		name,
		source: `${name}.js`,
	}));
	const separator = '<i class="sep">·</i>';
	const root = buildTreeWithRecords(
		'<b data-label="a.b">Title</b>',
		undefined,
		{
			"scripts/check/texts/settings.mjs": [
				{ ...soupRow, files: ["cloudsoup/later/rows.js"] },
			],
			"src/cloudsoup/build/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/rows.js": `window.CTales.parts.register("rows", ${JSON.stringify([separator, separator])});`,
			"dist/cloudsoup/later/other.js": `window.CTales.parts.register("other", ${JSON.stringify([separator])});`,
		},
	);
	const result = inspect(root);

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some((line) =>
			line.includes(
				'later/other.js#0:1: the text "·" lies in no element marked',
			),
		),
	);
	assert.match(result.last, PART_TEXT_FINDING_SUMMARY_PATTERN);
});

it("reads Forest checkpoint-only parts and rejects broken positions and unmarked embedded text", () => {
	const fields = { game: ["collect"], phase: ["turn"], revision: [0] };
	const position = { game: 0, phase: 0, revision: 0 };
	const data = {
		"review-collect": { fields, positions: { first: position } },
		"review-flash": {
			fields,
			positions: { first: { ...position, revision: 1 } },
		},
		"review-ladder": { fields, positions: {} },
		"review-last-card": {
			fields,
			positions: { first: position },
			html: "<p>Stray word</p>",
		},
		table: {},
	};
	const files = Object.keys(data).map((name) => ({
		name,
		source: `${name}.js`,
	}));
	const root = {
		"src/cloudforest/build/config.mjs": {
			parts: { out: "cloudforest/parts", files },
		},
		"dist/cloudforest/index.html": '<p data-label="a.b">Title</p>',
		"src/cloudforest/locales/a.json": { b: "Title" },
		"scripts/check/texts/settings.mjs": [],
		...Object.fromEntries(
			Object.entries(data).map(([name, value]) => [
				`dist/cloudforest/parts/${name}.js`,
				`window.CTales.parts.register(${JSON.stringify(name)}, ${JSON.stringify(value)});`,
			]),
		),
	};
	const result = inspect(root, { args: ["cloudforest", "--dry"] });

	assert.equal(result.code, 1);
	for (const name of ["review-flash", "review-ladder", "table"]) {
		assert.ok(
			result.lines.some(
				(line) => line.includes("NOREAD") && line.includes(`/${name}.js`),
			),
		);
	}
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes("review-last-card.js#html") &&
				line.includes("Stray word"),
		),
	);
	assert.match(result.last, FOREST_PART_FINDINGS_PATTERN);
});

it("judges the text rendered from the records inside a compressed question part", () => {
	const question = {
		id: "q",
		kind: "what",
		family: "decode",
		ask: "Fixture stem",
		choices: [],
		services: [],
		thread: [],
	};
	const content = gzipSync(
		JSON.stringify({
			id: "sample",
			areaName: { name: "Sample", field: "area" },
			groups: {},
			questions: [question],
			services: {},
		}),
	).toString("base64");
	const root = {
		"scripts/check/texts/settings.mjs": [],
		"src/cloudballoon/build/config.mjs": {
			parts: {
				out: "cloudballoon/parts",
				files: [{ name: "sample", source: "sample.js" }],
			},
		},
		"src/cloudballoon/locales/kind.json": { what: "What" },
		"src/cloudballoon/locales/common.json": { newTab: "New tab" },
		"dist/cloudballoon/index.html": '<p data-label="kind.what">What</p>',
		"dist/cloudballoon/parts/sample.js": `window.CTales.parts.register("sample", "${content}");`,
	};
	const result = inspect(root);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes("parts/sample.js#q") &&
				line.includes('the text "Fixture stem" lies in no element marked'),
		),
	);
	assert.match(result.last, ONE_PART_TEXT_FINDING_PATTERN);
});

for (const [kind, valueKey, caseScope] of [
	["value", "text", "facts[id=object-size]"],
	["comparison cell", "text", "comparison.rows[0].cells[1]"],
	["figure", "value", "facts[id=request-size]"],
]) {
	for (const [state, stored, shown, want] of [
		["matching", "For new objects", "For new objects", null],
		[
			"different",
			"For new objects",
			"For old objects",
			"differs from its field",
		],
		["missing", undefined, "For new objects", "names no field"],
	])
		it(`checks the ${state} condition of a ${kind} against its own record`, () => {
			const service = "cloudsoup/areas/storage.json#services[id=service-one]";
			const reference = `${service}.${caseScope}`;
			const record = {
				[valueKey]: { ref: `${reference}.text`, text: "1 GB" },
				condition: stored,
			};
			const pageText = `<p data-field="${reference}.condition">${shown}</p>`;
			const tree = buildTreeWithRecords(pageText, undefined, {
				"scripts/check/texts/settings.mjs": [],
				"data/cloudsoup/cards/storage.json": [
					{ name: { ref: `${service}.name`, text: "One" }, record },
				],
				"src/shared/locales/fixture.json": { title: "Fixture" },
				"package.json": { version: "1.0.0" },
				LICENSE: "Code licence",
				"LICENSE-CONTENT": "Content licence",
				"scripts/build/product/product.mjs": `import { mkdirSync, writeFileSync } from 'node:fs';
          mkdirSync('dist/cloudsoup', { recursive: true });
          writeFileSync('dist/cloudsoup/index.html', ${JSON.stringify(pageText)});`,
			});
			const result = inspect(tree, {
				args: ["cloudsoup", "--dry"],
			});

			checkConditionTexts(result, reference, want);
		});
}
