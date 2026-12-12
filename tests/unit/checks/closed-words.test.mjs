// Unit tests of the closed-words check (scripts/check/closed-words.mjs and closed-words/judge.mjs). Claims, from the
// local records' closed sets. Every displayed value has a word in the site's locales:
//   1. An element that shows a value of a closed set (`data-closed-set`, `data-closed-value`, `data-label`) shown by the
//      word its key names, in the text of that word, with every value of the set mapped to a word, is no finding.
//   2. An unknown closed set, a value the set does not hold, a value with no `data-label`, a key that names no word,
//      a text other than the word's, a key other than the one the map gives, and the two marks apart are each a finding.
//   3. A value of a shown set that the map lacks, a map key that names no word, and a map row for a value the set does not
//      hold are findings; a map row for a set no held page shows is stale.
//   4. A plural word `{ one, many }` is shown by either form; a word with a placeholder is not compared.
//   5. With the list of held sites empty the check is green and says it held no site; run on a site by `--dry` against a made
//      site it reads the sets from the local schemas, and finds a value of a shown set that the map gives no word.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { parse } from "../../../scripts/check/html.mjs";
import {
	judge,
	staleSets,
} from "../../../scripts/check/closed-words/judge.mjs";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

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
const context = { closedSets: () => SETS, word: (key) => WORDS[key] };

const shows = (value, key, text, set = SET) =>
	`<b data-closed-set="${set}" data-closed-value="${value}"${key ? ` data-label="${key}"` : ""}>${text}</b>`;
const run = (body, words = MAP) =>
	judge({
		site: "soup",
		pages: [{ path: "p.html", tree: parse(`<body>${body}</body>`) }],
		context,
		words,
	});
const findingsOf = (body, words) => run(body, words).findings;
const treeWithRecords = (page, files = {}) =>
	makeTree({
		"data/cloudsoup/schemas/closed-sets.schema.json": {
			type: "array",
			minItems: 1,
		},
		"data/cloudsoup/closed-sets.json": SETS,
		"dist/cloudsoup/index.html": page,
		"src/cloudsoup/pages/config.mjs": {},
		...files,
	});

describe("closed-words judge", () => {
	it("passes a value shown by its word with every value of the set mapped, and counts it", () => {
		const result = run(shows("small", "size.small", "Small"));
		assert.deepEqual(result.findings, []);
		assert.deepEqual(result.counts, { "shown values": 1, "shown sets": 1 });
	});

	it("finds an unknown closed set", () => {
		assert.match(
			findingsOf(
				shows("small", "size.small", "Small", "cloudsoup/areas#mood"),
			)[0],
			/names no closed set in the product’s data\/closed-sets\.json/,
		);
	});

	it("finds a value the set does not hold", () => {
		assert.match(
			findingsOf(shows("medium", "size.small", "Small"))[0],
			/shows the value "medium", which the set cloudsoup\/areas#size does not hold/,
		);
	});

	it("finds a value with no data-label", () => {
		assert.match(
			findingsOf(shows("small", "", "Small"))[0],
			/with no data-label: the value has no word/,
		);
	});

	it("finds a key that names no word, and a text that is not the word", () => {
		assert.ok(
			findingsOf(shows("small", "size.tiny", "Tiny")).some((finding) =>
				/by the key size\.tiny, which names no word/.test(finding),
			),
		);
		assert.match(
			findingsOf(shows("small", "size.small", "Tiny"))[0],
			/shows "Tiny" for "small".+its word size\.small is "Small"/,
		);
	});

	it("finds a value shown by the word of another value", () => {
		assert.ok(
			findingsOf(shows("small", "size.large", "Large")).some((finding) =>
				/by the word size\.large, which closed-words\/words\.json maps to size\.small/.test(
					finding,
				),
			),
		);
	});

	it("finds the two marks apart", () => {
		assert.match(
			findingsOf(
				'<b data-closed-value="small" data-label="size.small">Small</b>',
			)[0],
			/carries data-closed-set and data-closed-value apart/,
		);
		assert.match(
			findingsOf(`<b data-closed-set="${SET}">Small</b>`)[0],
			/carries data-closed-set and data-closed-value apart/,
		);
	});

	it("shows a plural word by either of its forms and does not compare a word with a placeholder", () => {
		assert.deepEqual(findingsOf(shows("large", "size.large", "Large")), []);
		assert.deepEqual(
			findingsOf(shows("large", "size.large", "Large ones")),
			[],
		);
		const mapped = { [SET]: { ...MAP[SET], small: "size.count" } };
		assert.deepEqual(
			findingsOf(shows("small", "size.count", "Size 4"), mapped),
			[],
		);
	});

	it("finds a value of a shown set that the map lacks, a key of the map that names no word and a row for a value the set lacks", () => {
		const lacking = findingsOf(shows("small", "size.small", "Small"), {
			[SET]: { small: "size.small" },
		});
		assert.deepEqual(lacking, [
			'soup: the value "large" of the set cloudsoup/areas#size has no word: closed-words/words.json maps none',
		]);
		const unknown = findingsOf(shows("small", "size.small", "Small"), {
			[SET]: { ...MAP[SET], large: "size.huge" },
		});
		assert.deepEqual(unknown, [
			'soup: the value "large" of the set cloudsoup/areas#size is mapped to size.huge, which names no word of the site or the family',
		]);
		const extra = findingsOf(shows("small", "size.small", "Small"), {
			[SET]: { ...MAP[SET], medium: "size.small" },
		});
		assert.deepEqual(extra, [
			'soup: closed-words/words.json maps "medium" of cloudsoup/areas#size, which the set does not hold',
		]);
	});

	it("does not ask for the words of a set no page shows, and names a map row for such a set as stale", () => {
		const result = run("<p>nothing</p>");
		assert.deepEqual(result.findings, []);
		assert.deepEqual(staleSets(MAP, result.shownSets), [
			"closed-words/words.json maps the set cloudsoup/areas#size, which no page of a held site shows",
		]);
		assert.deepEqual(staleSets(MAP, new Set([SET])), []);
	});
});

describe("closed-words check", () => {
	after(removeTrees);

	it("reports unused mappings only when every held site has been checked", () => {
		const unused = "cloudsoup/areas#status";
		const root = treeWithRecords(shows("small", "size.small", "Small"), {
			"scripts/check/closed-words/sites.json": ["cloudsoup"],
			"scripts/check/closed-words/words.json": { ...MAP, [unused]: {} },
			"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
		});
		const scoped = runCheck("closed-words", root, ["cloudsoup"]);
		assert.equal(scoped.code, 0, scoped.lines.join("\n"));
		assert.match(scoped.last, /1 shown values read, 0 findings in cloudsoup$/);
		const full = runCheck("closed-words", root);
		assert.equal(full.code, 1);
		assert.ok(
			full.lines.includes(
				`closed-words: closed-words/words.json maps the set ${unused}, which no page of a held site shows`,
			),
		);
	});

	it("is green with the list of held sites empty, says it held no site and has read its planted pages", () => {
		const result = runCheck("closed-words", makeTree());
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/^closed-words: \d+ planted pages read, 0 sites held, 0 pages read, 0 parts read, 0 shown values read, 0 findings$/,
		);
	});

	it("reads the closed sets of a made site data by --dry and finds the values the map gives no word", () => {
		const page = `<body>${shows("small", "size.small", "Small")}</body>`;
		const result = runCheck(
			"closed-words",
			treeWithRecords(page, {
				"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			}),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'closed-words: cloudsoup: the value "small" of the set cloudsoup/areas#size has no word: closed-words/words.json maps none',
			),
		);
		assert.ok(
			result.lines.includes(
				'closed-words: cloudsoup: the value "large" of the set cloudsoup/areas#size has no word: closed-words/words.json maps none',
			),
		);
		assert.match(
			result.last,
			/1 sites held, 1 pages read, 0 parts read, 1 shown values read/,
		);
	});

	const check = (label) =>
		runCheck(
			"all",
			treeWithRecords(shows("small", "size.small", "Small"), {
				"scripts/check/closed-words/sites.json": ["cloudsoup"],
				"scripts/check/closed-words/words.json": MAP,
				"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
				"src/cloudsoup/pages/config.mjs": {
					parts: {
						out: "cloudsoup/later",
						files: [{ name: "sizes", source: "input.js" }],
					},
				},
				"dist/cloudsoup/later/sizes.js": `window.CTales.parts.register("sizes", ${JSON.stringify(shows("small", "size.small", label))});`,
			}),
			["--check=closed-words"],
		);

	it("N136 names the part that uses a sibling’s word while the page shows the same value correctly", () => {
		const planted = check("Large");
		assert.equal(planted.code, 1);
		const diagnostic = planted.lines.filter((line) =>
			line.startsWith("closed-words: dist/"),
		);
		assert.equal(diagnostic.length, 1);
		assert.match(
			diagnostic[0],
			/later\/sizes\.js.*shows "Large" for "small".*its word size\.small is "Small"/,
		);
		assert.ok(
			planted.lines.some((line) =>
				/^closed-words:.*1 pages read, 1 parts read, 2 shown values read, 1 finding$/.test(
					line,
				),
			),
		);
	});

	it("N136 accepts the correct label in both markup sources", () => {
		const lawful = check("Small");
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.some((line) =>
				/^closed-words:.*1 pages read, 1 parts read, 2 shown values read, 0 findings$/.test(
					line,
				),
			),
		);
	});

	it("finds a raw closed value in part markup even when the page shows its marked word", () => {
		const root = treeWithRecords(shows("small", "size.small", "Small"), {
			"scripts/check/closed-words/sites.json": ["cloudsoup"],
			"scripts/check/closed-words/words.json": MAP,
			"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			"src/cloudsoup/pages/config.mjs": {
				parts: {
					out: "cloudsoup/later",
					files: [{ name: "sizes", source: "input.js" }],
				},
			},
			"dist/cloudsoup/later/sizes.js":
				'window.CTales.parts.register("sizes", "<i>large</i>");',
		});
		const result = runCheck("closed-words", root);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) => line.includes("later/sizes.js") && line.includes('"large"'),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 1 parts read, 1 shown values read, 1 finding$/,
		);
	});

	it("reports a declared part by name when its built registration is missing or broken", () => {
		const files = ["missing", "broken", "sound"].map((name) => ({
			name,
			source: name + ".js",
		}));
		const root = treeWithRecords("<p>Page</p>", {
			"scripts/check/closed-words/sites.json": ["cloudsoup"],
			"scripts/check/closed-words/words.json": MAP,
			"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			"src/cloudsoup/pages/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/broken.js":
				'window.CTales.parts.register("decoy", "<p>Small</p>");',
			"dist/cloudsoup/later/sound.js": `window.CTales.parts.register("sound", ${JSON.stringify(shows("large", "size.large", "Large"))});`,
		});
		const result = runCheck("closed-words", root);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) => line.includes("NOREAD") && line.includes("later/missing.js"),
			),
		);
		assert.ok(
			result.lines.some(
				(line) => line.includes("NOREAD") && line.includes("later/broken.js"),
			),
		);
		assert.match(
			result.last,
			/1 pages read, 1 parts read, 1 shown values read, 2 findings$/,
		);
	});

	it("ends on its count line, red, where the tree it checks keeps no table of words", () => {
		const result = runCheck("closed-words", makeTree(), [], {
			defaults: false,
		});
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"closed-words: scripts/check/closed-words/words.json: the table of the closed sets' words is missing",
			),
		);
		assert.equal(
			result.last,
			"closed-words: 0 tables of words read, 1 finding",
		);
	});

	it("ends red, naming the reason, where the pages of a held site show no value of a closed set", () => {
		const result = runCheck(
			"closed-words",
			treeWithRecords("<body><p>none</p></body>"),
			["cloudsoup", "--dry"],
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.startsWith(
					"closed-words: read no shown values: the pages of a held site show no value of a closed set",
				),
			),
		);
	});
});
