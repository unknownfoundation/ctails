// Exercise query slots, omissions and encoded bounds of the family web search.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readFamilyWord as word } from "../../../../src/shared/build/words.mjs";
import {
	buildWebSearch,
	buildWebSearchLink,
} from "../../../../src/shared/sources/web-search.mjs";
import {
	answer,
	entry,
	section,
} from "../../../fixtures/shared/web-search-subjects.mjs";

const ANSWER_RULES_PICK_SINGLE_PATTERN = /answer._rules.pick.single.unlisted/;

const WHICH_DETAIL_SETTLES_PATTERN = /Which detail settles it\?/;

const CAF_C3_A9_PATTERN = /C%2B%2B%20%26%20caf%C3%A9%27s%20%231/;

const FIELD_PICK_PATTERN = /field pick/;

const SECTION_RULES_UNLISTED_PATTERN = /section._rules.unlisted/;

const LENGTH_CAP_PATTERN = /length cap/;

const WHICH_FITS_ANSWER_ONE_PATTERN = /^Which fits\? Answer: One\./;

it("names a displayed subject separately from the query and omits the link for an omitted route", () => {
	const result = buildWebSearchLink(
		answer,
		{ ...answer, ask: "Which storage service fits?" },
		word,
	);

	assert.equal(
		result.label,
		"Search the web about the question: Which storage service fits? (opens a new tab)",
	);
	assert.equal(result.visible, "Search the web");
	assert.match(result.query, WHICH_FITS_ANSWER_ONE_PATTERN);
	assert.equal(
		buildWebSearchLink({ ...section, kind: "use" }, section, word),
		null,
	);
});

for (const [title, subject, expected] of [
	[
		"asks why a missed pick falls short",
		{ ...answer, moment: "wrong", pick: ["Two"] },
		/I picked Two\. Why does the correct answer fit/,
	],
	[
		"asks about each choice in a right pair, without repeating the picks",
		{ ...answer, answer: ["One", "Two"], pick: ["Two", "One"] },
		/Answer: One and Two\. What does each correct choice contribute/,
	],
	[
		"asks about both roles and keeps the overlap in a missed pair",
		{
			...answer,
			moment: "wrong",
			answer: ["One", "Two"],
			pick: ["One", "Three"],
		},
		/Answer: One and Two\. I picked One and Three\. What does each correct choice contribute, and which of my picks/,
	],
	[
		"asks how to arrive at the answer after a timeout",
		{ ...answer, moment: "late", pick: [] },
		/Answer: One\. How can I work from the clues/,
	],
	[
		"uses the clue to confirm a spoken right answer",
		{ ...answer, mode: "aloud", pick: [] },
		/Answer: One\. Which clue supports the answer I gave aloud/,
	],
	[
		"helps a spoken miss find the clue",
		{ ...answer, mode: "aloud", moment: "wrong", pick: [] },
		/Answer: One\. Which clue should I use/,
	],
	[
		"omits a service prefix the stem already names",
		{ ...answer, service: "Service", ask: "Say what Service does." },
		/^Say what Service does\./,
	],
	[
		"keeps the shown service when it supplies context",
		{ ...answer, service: "Service" },
		/^Service\. Which fits\?/,
	],
	[
		"keeps a distinct item once and drops the duplicated heading",
		{ ...section, items: ["Storage", "Volume", "Volume"] },
		/^Example, "Storage" \(Volume\):/,
	],
	[
		"asks about support for this version on its shown date",
		{
			...entry,
			kind: "version",
			moment: "end-date-set",
			state: "Ends 31 Dec 2030",
			replacement: "not-recorded",
			destination: "",
		},
		/\(Ends 31 Dec 2030\)\. What support will this version lose\?/,
	],
	[
		"asks what the status means when a destination is missing",
		{
			...entry,
			kind: "entry",
			moment: "shut-down",
			state: "Ended",
			replacement: "not-recorded",
			destination: "",
		},
		/\(Ended\)\. What does this status mean for customers\?/,
	],
]) {
	it(title, () => {
		const result = buildWebSearch(subject, word);
		assert.match(result.query, expected);
		assert.equal(new URL(result.href).searchParams.get("q"), result.query);
		assert.equal(
			result.href,
			"https://www." +
				"google.com/search?q=" +
				encodeURIComponent(result.query).replace(
					/[!'()*]/g,
					(sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
				),
		);
		assert.ok(result.query.endsWith("?"));
	});
}

it("returns an explicit omission for an unmarked spoken answer and a use section", () => {
	assert.equal(
		buildWebSearch(
			{ ...answer, mode: "aloud", moment: "unmarked", pick: [] },
			word,
		),
		null,
	);
	assert.equal(buildWebSearch({ ...section, kind: "use" }, word), null);
});

it("uses only the question built for each subject", () => {
	assert.equal(
		buildWebSearch(answer, word).query,
		"Which fits? Answer: One. Which clue confirms this answer?",
	);
	assert.equal(
		buildWebSearch(section, word).query,
		'Example, "Storage" (Volume): What do these parts do, and how do they fit together?',
	);
	assert.equal(
		buildWebSearch(entry, word).query,
		"Old name (Renamed) → New name. What changed with the rename?",
	);
	assert.equal(buildWebSearch({ ...section, kind: "else" }, word), null);
});

it("refuses a picked miss whose pick has no text", () => {
	assert.throws(
		() => buildWebSearch({ ...answer, moment: "wrong", pick: [" "] }, word),
		new RegExp(FIELD_PICK_PATTERN),
	);
});

it("refuses a new kind and an unknown verdict without a rule", () => {
	assert.throws(
		() => buildWebSearch({ ...section, kind: "unlisted" }, word),
		new RegExp(SECTION_RULES_UNLISTED_PATTERN),
	);
	assert.throws(
		() => buildWebSearch({ ...answer, moment: "unlisted" }, word),
		new RegExp(ANSWER_RULES_PICK_SINGLE_PATTERN),
	);
});

it("reads the ask chosen in the family data", () => {
	const changed = (key) =>
		({
			"search.webSearch.answer._rules.pick.single.right": "testOnly",
			"search.webSearch.answer.phrases.testOnly": "Which detail settles it?",
		})[key] ?? word(key);
	assert.match(
		buildWebSearch(answer, changed).query,
		WHICH_DETAIL_SETTLES_PATTERN,
	);
});

const capSubject = {
	...answer,
	situation: "First sentence. Final detail.",
	ask: "Why C++ & café's #1?",
};

for (const [cap, query, length] of [
	[
		180,
		"First sentence. Final detail. Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		179,
	],
	[
		179,
		"First sentence. Final detail. Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		179,
	],
	[
		178,
		"First sentence. Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		161,
	],
	[
		161,
		"First sentence. Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		161,
	],
	[
		160,
		"Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		141,
	],
	[
		141,
		"Why C++ & café's #1? Answer: One. Which clue confirms this answer?",
		141,
	],
]) {
	it(`trims optional context at sentence boundaries to the encoded cap of ${cap}`, () => {
		const actual = buildWebSearch(capSubject, word, cap);
		assert.equal(actual.query, query);
		assert.equal(actual.href.length, length);
		assert.match(actual.href, CAF_C3_A9_PATTERN);
		assert.deepEqual(
			[...new URL(actual.href).searchParams.entries()],
			[["q", query]],
		);
	});
}

it("refuses an encoded cap below the minimum query length", () => {
	assert.throws(
		() => buildWebSearch(capSubject, word, 140),
		new RegExp(LENGTH_CAP_PATTERN),
	);
});

it("drops the optional section items as one group at the cap", () => {
	for (const [cap, query, length] of [
		[
			157,
			'Example, "Storage" (Volume): What do these parts do, and how do they fit together?',
			156,
		],
		[
			156,
			'Example, "Storage" (Volume): What do these parts do, and how do they fit together?',
			156,
		],
		[
			155,
			'Example, "Storage": What do these parts do, and how do they fit together?',
			141,
		],
	]) {
		const actual = buildWebSearch(section, word, cap);
		assert.equal(actual.query, query);
		assert.equal(actual.href.length, length);
		assert.deepEqual(
			[...new URL(actual.href).searchParams.entries()],
			[["q", query]],
		);
	}
});

it("the default 1400-character bound preserves the ask and removes excess context", () => {
	const first = "First clue.";
	const last = `The ${"detail ".repeat(300)}ends.`;
	const oversized = buildWebSearch(
		{ ...answer, situation: `${first} ${last}` },
		word,
	);
	assert.equal(
		oversized.query,
		"First clue. Which fits? Answer: One. Which clue confirms this answer?",
	);
	assert.equal(oversized.href.length, 127);
	assert.ok(oversized.href.length <= 1400);
	assert.ok(oversized.query.includes("Which fits?"));

	const withItems = buildWebSearch(
		{ ...section, items: [`Long ${"item ".repeat(300)}`] },
		word,
	);
	assert.equal(
		withItems.query,
		'Example, "Storage": What do these parts do, and how do they fit together?',
	);
	assert.equal(withItems.href.length, 141);
	assert.ok(withItems.href.length <= 1400);
});
