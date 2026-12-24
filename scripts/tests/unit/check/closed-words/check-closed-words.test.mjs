// A planted enumeration proves that the visible word and locale key belong to its registered value.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	checkClosedWords,
	resolveStaleWordSets,
} from "../../../../check/closed-words/check-closed-words.mjs";

const NAMES_NO_CLOSED_SET_IN_THE_PRODUCT_DATA_SETS_JSON_PATTERN =
	/names no closed set in the product’s closed-sets record/;

const UNKNOWN_SIZE_VALUE_PATTERN =
	/shows the value "medium", which the set cloudsoup\/areas#size does not hold/;

const WITH_NO_DATA_LABEL_THE_VALUE_HAS_WORD_PATTERN =
	/with no data-label: the value has no word/;

const UNKNOWN_SIZE_WORD_PATTERN = /by the key size\.tiny, which names no word/;

const SHOWS_TINY_FOR_SMALL_ITS_WORD_SIZE_IS_PATTERN =
	/shows "Tiny" for "small".+its word size\.small is "Small"/;

const WRONG_SIZE_WORD_MAPPING_PATTERN =
	/by the word size\.large, which closed-words\/words\.json maps to size\.small/;

const CARRIES_DATA_CLOSED_SET_AND_VALUE_APART_PATTERN =
	/carries data-closed-set and data-closed-value apart/;

const WRONG_LAZY_SIZE_WORD_PATTERN =
	/later\/sizes\.js.*shows "Large" for "small".*its word size\.small is "Small"/;

const SET = "cloudsoup/areas#size";

const SETS = [
	{
		product: "cloudsoup",
		schema: "areas",
		field: "size",
		alternative: null,
		nullable: false,
		values: ["small", "large"],
	},
];

const WORDS = {
	"size.small": "Small",
	"size.large": { one: "Large", many: "Large ones" },
	"size.count": "Size {count}",
};

const MAP = { [SET]: { small: "size.small", large: "size.large" } };

const context = { listClosedSets: () => SETS, readWord: (key) => WORDS[key] };

const buildShownWord = (value, key, { text, set = SET }) =>
	`<b data-closed-set="${set}" data-closed-value="${value}"${key ? ` data-label="${key}"` : ""}>${text}</b>`;

const run = (body, words = MAP) =>
	checkClosedWords({
		site: "soup",
		pages: [{ path: "p.html", tree: parseHtml(`<body>${body}</body>`) }],
		context,
		words,
	});

const readFindings = (body, words) => run(body, words).findings;

it("ignores raw closed values in scripts, templates and marked ancestors", () => {
	assert.deepEqual(
		readFindings(
			'<script>large</script><template><p>large</p></template><p data-field="record#size"><b>large</b></p>',
		),
		[],
	);
	assert.deepEqual(readFindings("<p>large</p>"), [
		'p.html:1: unmarked closed value "large"',
	]);
});

it("checks reader-facing code and hidden states whose text can be revealed", () => {
	assert.deepEqual(readFindings("<code>large</code>\n<p hidden>large</p>"), [
		'p.html:1: unmarked closed value "large"',
		'p.html:2: unmarked closed value "large"',
	]);
});

describe("closed-words judge", () => {
	it("finds an unknown closed set", () => {
		assert.match(
			readFindings(
				buildShownWord("small", "size.small", {
					text: "Small",
					set: "cloudsoup/areas#mood",
				}),
			)[0],
			NAMES_NO_CLOSED_SET_IN_THE_PRODUCT_DATA_SETS_JSON_PATTERN,
		);
	});

	it("finds a value the set does not hold", () => {
		assert.match(
			readFindings(
				buildShownWord("medium", "size.small", { text: "Small" }),
			)[0],
			UNKNOWN_SIZE_VALUE_PATTERN,
		);
	});

	it("finds a value with no data-label", () => {
		assert.match(
			readFindings(buildShownWord("small", "", { text: "Small" }))[0],
			WITH_NO_DATA_LABEL_THE_VALUE_HAS_WORD_PATTERN,
		);
	});

	it("finds a key that names no word, and a text that is not the word", () => {
		assert.ok(
			readFindings(buildShownWord("small", "size.tiny", { text: "Tiny" })).some(
				(finding) => UNKNOWN_SIZE_WORD_PATTERN.test(finding),
			),
		);
		assert.match(
			readFindings(buildShownWord("small", "size.small", { text: "Tiny" }))[0],
			SHOWS_TINY_FOR_SMALL_ITS_WORD_SIZE_IS_PATTERN,
		);
	});

	it("finds a value shown by the word of another value", () => {
		assert.ok(
			readFindings(
				buildShownWord("small", "size.large", { text: "Large" }),
			).some((finding) => WRONG_SIZE_WORD_MAPPING_PATTERN.test(finding)),
		);
	});

	it("finds the two marks apart", () => {
		assert.match(
			readFindings(
				'<b data-closed-value="small" data-label="size.small">Small</b>',
			)[0],
			CARRIES_DATA_CLOSED_SET_AND_VALUE_APART_PATTERN,
		);
		assert.match(
			readFindings(`<b data-closed-set="${SET}">Small</b>`)[0],
			CARRIES_DATA_CLOSED_SET_AND_VALUE_APART_PATTERN,
		);
	});

	it("shows a plural word by either of its forms and does not compare a word with a placeholder", () => {
		assert.deepEqual(
			readFindings(buildShownWord("large", "size.large", { text: "Large" })),
			[],
		);
		assert.deepEqual(
			readFindings(
				buildShownWord("large", "size.large", { text: "Large ones" }),
			),
			[],
		);

		const mapped = { [SET]: { ...MAP[SET], small: "size.count" } };

		assert.deepEqual(
			readFindings(
				buildShownWord("small", "size.count", { text: "Size 4" }),
				mapped,
			),
			[],
		);
	});

	it("finds a value of a shown set that the map lacks, a key of the map that names no word and a row for a value the set lacks", () => {
		const lacking = readFindings(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				[SET]: { small: "size.small" },
			},
		);

		assert.deepEqual(lacking, [
			'soup: the value "large" of the set cloudsoup/areas#size has no word: closed-words/words.json maps none',
		]);

		const unknown = readFindings(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				[SET]: { ...MAP[SET], large: "size.huge" },
			},
		);

		assert.deepEqual(unknown, [
			'soup: the value "large" of the set cloudsoup/areas#size is mapped to size.huge, which names no word of the site or the family',
		]);

		const extra = readFindings(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				[SET]: { ...MAP[SET], medium: "size.small" },
			},
		);

		assert.deepEqual(extra, [
			'soup: closed-words/words.json maps "medium" of cloudsoup/areas#size, which the set does not hold',
		]);
	});
});

const checkPartAndPage = (partLabel) =>
	checkClosedWords({
		site: "cloudsoup",
		context,
		words: MAP,
		pages: [
			{
				path: "dist/cloudsoup/index.html",
				tree: parseHtml(
					buildShownWord("small", "size.small", { text: "Small" }),
				),
			},
			{
				path: "dist/cloudsoup/later/sizes.js",
				tree: parseHtml(
					buildShownWord("small", "size.small", { text: partLabel }),
				),
			},
		],
	});

it("names the part that uses a sibling’s word while the page shows the same value correctly", () => {
	const result = checkPartAndPage("Large");
	assert.equal(result.findings.length, 1);
	assert.match(result.findings[0], WRONG_LAZY_SIZE_WORD_PATTERN);
	assert.deepEqual(result.counts, { "shown values": 2, "shown sets": 1 });
});

it("accepts the correct label in both markup sources", () => {
	const result = checkPartAndPage("Small");
	assert.deepEqual(result.findings, []);
	assert.deepEqual(result.counts, { "shown values": 2, "shown sets": 1 });
});

it("reports unused mapping rows while keeping the sets a page did show", () => {
	const unused = "cloudsoup/areas#status";
	const other = "cloudsoup/areas#kind";
	assert.deepEqual(
		resolveStaleWordSets({ [unused]: {}, ...MAP, [other]: {} }, new Set([SET])),
		[
			"closed-words/words.json maps the set " +
				unused +
				", which no page of a held site shows",
			"closed-words/words.json maps the set " +
				other +
				", which no page of a held site shows",
		],
	);
});

describe("declared and unused word sets", () => {
	it("passes a value shown by its word with every value of the set mapped, and counts it", () => {
		const result = run(
			buildShownWord("small", "size.small", { text: "Small" }),
		);

		assert.deepEqual(result.findings, []);
		assert.deepEqual(result.counts, { "shown values": 1, "shown sets": 1 });
	});

	it("does not ask for the words of a set no page shows, and names a map row for such a set as stale", () => {
		const result = run("<p>nothing</p>");

		assert.deepEqual(result.findings, []);
		assert.deepEqual(resolveStaleWordSets(MAP, result.shownSets), [
			"closed-words/words.json maps the set cloudsoup/areas#size, which no page of a held site shows",
		]);
		assert.deepEqual(resolveStaleWordSets(MAP, new Set([SET])), []);
	});
});
