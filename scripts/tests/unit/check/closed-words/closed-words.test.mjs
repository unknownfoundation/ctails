import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildBuiltCheckValues } from "../../../../shared/testing/fixtures/built-check-values.mjs";
import { runClosedWords } from "../../../../check/closed-words/closed-words.mjs";

const TWO_CLOSED_WORD_FINDINGS_PATTERN =
	/1 pages read, 1 parts read, 1 shown values read, 2 findings$/;

const EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN = /1 sites held, 1 pages read/;

const TRAILING_IN_CLOUDSOUP_PATTERN = / in cloudsoup$/;

const EXPECTED_0_SITES_HELD_PAGES_READ_PATTERN = /0 sites held, 0 pages read/;

const SOUP_CLEAN_WORD_SUMMARY_PATTERN =
	/1 shown values read, 0 findings in cloudsoup$/;

const CLOUDFOREST_AREAS_SIZE_PATTERN = /cloudforest\/areas#size/;

const SINGLE_SHOWN_VALUE_SUMMARY_PATTERN =
	/1 sites held, 1 pages read, 0 parts read, 1 shown values read/;

const CLOSED_WORD_FINDING_SUMMARY_PATTERN =
	/1 pages read, 1 parts read, 1 shown values read, 1 finding$/;

const inspect = (
	files,
	{ args = [], checkOptions: { defaults = true } = {} } = {},
) => {
	const prepared = defaults
		? { "scripts/check/closed-words/settings.mjs": {}, ...files }
		: files;
	const { context, readers } = buildBuiltCheckValues(prepared, { args });
	const result = runClosedWords(context, readers);
	return { ...result, last: result.lines.at(-1), stderr: "" };
};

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

const MAP = { [SET]: { small: "size.small", large: "size.large" } };

const buildShownWord = (value, key, { text, set = SET }) =>
	`<b data-closed-set="${set}" data-closed-value="${value}"${key ? ` data-label="${key}"` : ""}>${text}</b>`;

const buildTreeWithRecords = (page, files = {}) => ({
	"src/cloudsoup/config/records/closed-sets.schema.json": {
		type: "array",
		minItems: 1,
	},
	"src/cloudsoup/config/records/closed-sets.mjs": SETS,
	"dist/cloudsoup/index.html": page,
	"src/cloudsoup/build/config.mjs": {},
	...files,
});

it("reads the site without a declared feature in dry review checks", () => {
	const root = buildTreeWithRecords("<p>No closed values</p>", {
		"dist/cloudsoup/review-cases.html": "<p>Review cases</p>",
	});

	for (const { args, scope } of [
		{ args: ["cloudsoup", "--dry", "--review-build"], scope: " in cloudsoup" },
		{ args: ["--review-build", "--dry", "cloudsoup"], scope: " in cloudsoup" },
		{ args: ["--dry", "--review-build"], scope: "" },
	]) {
		const result = inspect(root, { args });

		assert.equal(result.code, 1, result.stderr);
		assert.match(result.last, EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN);
		assert.ok(result.last.includes("finding"), result.last);
		assert.equal(
			result.last.match(TRAILING_IN_CLOUDSOUP_PATTERN)?.[0] ?? "",
			scope,
		);
		assert.ok(
			result.lines.some((line) => line.includes("read no shown values")),
		);
	}

	const published = inspect(root, { args: ["cloudsoup"] });
	assert.equal(published.code, 0, published.lines.join("\n"));
	assert.match(published.last, EXPECTED_0_SITES_HELD_PAGES_READ_PATTERN);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("closed-words check", () => {
	it("ignores an unmapped value in another product's closed set", () => {
		const other = "cloudforest/areas#size";
		const root = buildTreeWithRecords(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				"src/cloudforest/config/records/closed-sets.schema.json": {
					type: "array",
				},
				"src/cloudforest/config/records/closed-sets.mjs": [
					{ ...SETS[0], product: "cloudforest" },
				],
				"src/cloudforest/build/config.mjs": {},
				"src/cloudforest/build/templates/size.html": buildShownWord(
					"small",
					"size.small",
					{
						text: "Small",
						set: other,
					},
				),
				"src/cloudsoup/build/templates/size.html": buildShownWord(
					"small",
					"size.small",
					{
						text: "Small",
					},
				),
				"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
				"scripts/check/closed-words/settings.mjs": { ...MAP, [other]: {} },
				"dist/cloudforest/index.html": buildShownWord("small", "size.small", {
					text: "Small",
					set: other,
				}),
			},
		);
		const result = inspect(root, { args: ["cloudsoup"] });
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, SOUP_CLEAN_WORD_SUMMARY_PATTERN);
		const all = inspect(root);
		assert.equal(all.code, 1, all.stderr);
		assert.match(all.lines.join("\n"), CLOUDFOREST_AREAS_SIZE_PATTERN);
	});

	it("reports unused mappings only when every held site has been checked", () => {
		const unused = "cloudsoup/areas#status";
		const root = buildTreeWithRecords(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				"src/cloudsoup/build/templates/size.html": buildShownWord(
					"small",
					"size.small",
					{
						text: "Small",
					},
				),
				"scripts/check/closed-words/settings.mjs": { ...MAP, [unused]: {} },
				"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			},
		);
		const scoped = inspect(root, { args: ["cloudsoup"] });

		assert.equal(scoped.code, 0, scoped.lines.join("\n"));
		assert.match(scoped.last, SOUP_CLEAN_WORD_SUMMARY_PATTERN);

		const full = inspect(root);

		assert.equal(full.code, 1);
		assert.ok(
			full.lines.includes(
				`closed-words: closed-words/words.json maps the set ${unused}, which no page of a held site shows`,
			),
		);
	});

	it("reports a clean empty scope when no product supplies closed-set markup", () => {
		const result = inspect({});

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"closed-words: 14 planted pages read, 0 sites held, 0 pages read, 0 parts read, 0 shown values read, 0 findings",
		);
	});

	it("reads the closed sets of a made site data by --dry and finds the values the map gives no word", () => {
		const page = `<body>${buildShownWord("small", "size.small", { text: "Small" })}</body>`;
		const result = inspect(
			buildTreeWithRecords(page, {
				"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			}),
			{ args: ["cloudsoup", "--dry"] },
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
		assert.match(result.last, SINGLE_SHOWN_VALUE_SUMMARY_PATTERN);
	});

	const partWordFixture = {
		"src/cloudsoup/build/templates/size.html": buildShownWord(
			"small",
			"size.small",
			{
				text: "Small",
			},
		),
		"scripts/check/closed-words/settings.mjs": MAP,
		"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
		"src/cloudsoup/build/config.mjs": {
			parts: {
				out: "cloudsoup/later",
				files: [{ name: "sizes", source: "input.js" }],
			},
		},
	};

	it("finds a raw closed value in part markup even when the page shows its marked word", () => {
		const root = buildTreeWithRecords(
			buildShownWord("small", "size.small", { text: "Small" }),
			{
				...partWordFixture,
				"dist/cloudsoup/later/sizes.js":
					'window.CTales.parts.register("sizes", "<i>large</i>");',
			},
		);
		const result = inspect(root);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some(
				(line) => line.includes("later/sizes.js") && line.includes('"large"'),
			),
		);
		assert.match(result.last, CLOSED_WORD_FINDING_SUMMARY_PATTERN);
	});

	it("reports a declared part by name when its built registration is missing or broken", () => {
		const files = ["missing", "broken", "sound"].map((name) => ({
			name,
			source: `${name}.js`,
		}));
		const root = buildTreeWithRecords("<p>Page</p>", {
			"src/cloudsoup/build/templates/size.html": buildShownWord(
				"small",
				"size.small",
				{
					text: "Small",
				},
			),
			"scripts/check/closed-words/settings.mjs": MAP,
			"src/cloudsoup/locales/size.json": { small: "Small", large: "Large" },
			"src/cloudsoup/build/config.mjs": {
				parts: { out: "cloudsoup/later", files },
			},
			"dist/cloudsoup/later/broken.js":
				'window.CTales.parts.register("decoy", "<p>Small</p>");',
			"dist/cloudsoup/later/sound.js": `window.CTales.parts.register("sound", ${JSON.stringify(buildShownWord("large", "size.large", { text: "Large" }))});`,
		});
		const result = inspect(root);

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
		assert.match(result.last, TWO_CLOSED_WORD_FINDINGS_PATTERN);
	});

	it("ends on its count line, red, where the tree it checks keeps no table of words", () => {
		const result = inspect({}, { checkOptions: { defaults: false } });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"closed-words: scripts/check/closed-words/settings.mjs: the table of the closed sets' words is missing",
			),
		);
		assert.equal(
			result.last,
			"closed-words: 0 tables of words read, 1 finding",
		);
	});

	it("ends red, naming the reason, where the pages of a held site show no value of a closed set", () => {
		const result = inspect(buildTreeWithRecords("<body><p>none</p></body>"), {
			args: ["cloudsoup", "--dry"],
		});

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
