// Exercise query slots, omissions and encoded bounds of the family web search.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildWebSearch } from "../../../src/shared/views/sources/web-search.mjs";
import { WEB_SEARCH_MAX_LENGTH } from "../../../src/shared/views/sources/web-search-config.mjs";
import { renderWebSearch } from "../../../src/shared/views/sources/web-search-link.mjs";
import { crossProductWord as word } from "../../../scripts/build/words.mjs";
import { escapeHtml } from "../../../src/shared/lib/escape.mjs";
import { parse, walk } from "../../../scripts/check/html.mjs";

const answer = {
	type: "answer",
	mode: "pick",
	moment: "right",
	ask: "Which fits?",
	answer: ["One"],
	pick: ["One"],
};
const section = {
	type: "section",
	kind: "comps",
	service: "Example",
	subHeading: "Storage",
	items: ["Volume"],
};
const entry = {
	type: "entry",
	kind: "rename",
	moment: "renamed",
	service: "Old name",
	state: "Renamed",
	replacement: "renamed",
	destination: "→ New name",
};

describe("Web search queries", () => {
	for (const [title, subject, expected] of [
		[
			"asks which clue confirms a right pick, without repeating the pick the answer already names",
			answer,
			/Answer: One\. Which clue confirms/,
		],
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
			"names both sides of a rename",
			entry,
			/^Old name \(Renamed\) → New name\. What changed with the rename\?/,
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
						(sign) => "%" + sign.charCodeAt(0).toString(16).toUpperCase(),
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

	it("refuses a picked miss with an empty pick slot", () => {
		assert.throws(
			() => buildWebSearch({ ...answer, moment: "wrong", pick: [] }, word),
			/pick count/,
		);
		assert.throws(
			() => buildWebSearch({ ...answer, moment: "wrong", pick: [" "] }, word),
			/field pick/,
		);
	});

	it("refuses a new kind and an unknown verdict without a rule", () => {
		assert.throws(
			() => buildWebSearch({ ...section, kind: "unlisted" }, word),
			/section._rules.unlisted/,
		);
		assert.throws(
			() => buildWebSearch({ ...answer, moment: "unlisted" }, word),
			/answer._rules.pick.single.unlisted/,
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
			/Which detail settles it\?/,
		);
	});

	it("names the displayed subject and new tab on a native link", () => {
		for (const [subject, expected] of [
			[answer, "Search the web about the question: Which fits?"],
			[section, "Search the web about Storage"],
			[entry, "Search the web about Old name"],
		]) {
			const html = renderWebSearch({ subject, word, escape: escapeHtml });
			const link = [...walk(parse(html))].find((node) => node.name === "a");
			assert.equal(link.attributes.target, "_blank");
			assert.equal(link.attributes.rel, "noopener noreferrer");
			assert.equal(
				link.attributes["aria-label"],
				expected + " (opens a new tab)",
			);
			assert.equal(link.attributes.tabindex, undefined);
			assert.match(html, />Search the web</);
		}
	});

	it("accepts the exact encoded cap and trims optional context at sentence boundaries", () => {
		const subject = {
			...answer,
			situation: "First sentence. Final detail.",
			ask: "Why C++ & café's #1?",
		};
		const full = buildWebSearch(subject, word);
		const shorter = buildWebSearch(
			{ ...subject, situation: "First sentence." },
			word,
		);
		const minimum = buildWebSearch({ ...subject, situation: "" }, word);
		assert.match(full.href, /C%2B%2B%20%26%20caf%C3%A9%27s%20%231/);
		assert.deepEqual([...new URL(full.href).searchParams.keys()], ["q"]);
		assert.equal(
			buildWebSearch(subject, word, full.href.length + 1).href,
			full.href,
		);
		assert.equal(
			buildWebSearch(subject, word, full.href.length).href,
			full.href,
		);
		assert.equal(
			buildWebSearch(subject, word, full.href.length - 1).href,
			shorter.href,
		);
		assert.equal(
			buildWebSearch(subject, word, shorter.href.length - 1).href,
			minimum.href,
		);
		assert.throws(
			() => buildWebSearch(subject, word, minimum.href.length - 1),
			/length cap/,
		);
		assert.ok(full.href.length < WEB_SEARCH_MAX_LENGTH);
	});

	it("drops the optional section items as one group at the cap", () => {
		const full = buildWebSearch(section, word);
		const bare = buildWebSearch({ ...section, items: [] }, word);
		assert.equal(
			buildWebSearch(section, word, full.href.length).href,
			full.href,
		);
		assert.equal(
			buildWebSearch(section, word, full.href.length - 1).href,
			bare.href,
		);
	});
});
