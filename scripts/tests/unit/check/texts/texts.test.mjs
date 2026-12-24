import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	inspectTextMarkings as inspect,
	FIELD,
	soupRow,
	buildTreeWithRecords,
} from "../../../../shared/testing/fixtures/text-marking-values.mjs";

const TEXT_PLANT_FINDING_SUMMARY_PATTERN =
	/^texts: \d+ planted pages read, 0 sites held, 0 pages read, 0 parts read, 0 text nodes read, 0 marked elements read, 0 computed dates read, 1 finding$/;

const SOUP_CLEAN_TEXT_SUMMARY_PATTERN =
	/^texts: \d+ planted pages read, 1 sites held, 1 pages read, 0 parts read, 3 text nodes read, 2 marked elements read, 0 computed dates read, 0 findings in cloudsoup$/;

const TRAILING_2_FINDINGS_IN_CLOUDSOUP_PATTERN = /2 findings in cloudsoup$/;

const UNMARKED_FOREST_DOT_PATTERN =
	/cloudforest\/index\.html:1: the text "·" lies in no element marked/;

const FOREST_TEXT_FINDING_SUMMARY_PATTERN =
	/1 pages read, 0 parts read, 3 text nodes read, 1 marked elements read, 0 computed dates read, 1 finding in cloudforest$/;

const EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN = /1 sites held, 1 pages read/;

const TRAILING_0_FINDINGS_IN_CLOUDSOUP_PATTERN = /0 findings in cloudsoup$/;

const CLOUDSUNSET_INDEX_HTML_OTHER_PRODUCT_PROSE_PATTERN =
	/cloudsunset\/index\.html.*Other product prose/;

const EXPECTED_1_SITES_HELD_2_PAGES_READ_PATTERN = /1 sites held, 2 pages read/;

const REVIEW_CASES_HTML_UNMARKED_CASE_PATTERN =
	/review-cases\.html:.*Unmarked review case/;

describe("texts check", () => {
	it("fails closed when no product is discovered even though its plants run", () => {
		const result = inspect({});

		assert.equal(result.code, 1);
		assert.ok(result.lines.includes("texts: no products discovered"));
		assert.match(result.last, TEXT_PLANT_FINDING_SUMMARY_PATTERN);
	});

	it("reads a site by --dry and ends green where each text is marked and each field as the made site data holds it", () => {
		const pageText = `<html><body><h1 data-label="a.b">Title</h1><p data-field="${FIELD}">One is a store</p><i class="sep">·</i></body></html>`;
		const result = inspect(buildTreeWithRecords(pageText), {
			args: ["cloudsoup", "--dry"],
		});

		assert.equal(result.code, 0);
		assert.match(result.last, SOUP_CLEAN_TEXT_SUMMARY_PATTERN);
	});

	it("reports the exact file whose exception went unused when another file still uses the mark", () => {
		const body = '<h1 data-label="a.b">Title</h1>';
		const other = "cloudsoup/other/index.html";
		const result = inspect(
			buildTreeWithRecords(`${body}<i class="sep">·</i>`, undefined, {
				"scripts/check/texts/settings.mjs": [
					{ ...soupRow, files: [...soupRow.files, other] },
				],
				[`dist/cloudsoup/${other}`]: `${body}<p>·</p>`,
			}),
			{ args: ["cloudsoup", "--dry"] },
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.includes(`${other}: <i.sep> uses no allowed text "·"`),
			),
		);
		assert.ok(
			result.lines.some((line) =>
				line.includes(`${other}:1: the text "·" lies in no element`),
			),
		);
		assert.match(result.last, TRAILING_2_FINDINGS_IN_CLOUDSOUP_PATTERN);
	});

	it("rejects a stray middle dot on a Forest page that also shows the dot from its locale", () => {
		const root = {
			"scripts/check/texts/settings.mjs": [
				{
					site: "cloudforest",
					files: ["cloudforest/index.html"],
					element: "a.foot-maker",
					text: "⁠",
					why: "keeps the leaving mark beside its link",
				},
			],
			"src/cloudforest/build/config.mjs": {},
			"src/cloudforest/locales/score.mjs": { between: " · " },
			"dist/cloudforest/index.html":
				'<body><span data-label="score.between"> · </span><i>·</i><a class="foot-maker">&#8288;</a></body>',
		};
		const result = inspect(root, { args: ["cloudforest", "--dry"] });

		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(result.lines[0], UNMARKED_FOREST_DOT_PATTERN);
		assert.match(result.last, FOREST_TEXT_FINDING_SUMMARY_PATTERN);
	});

	it("ends on its count line, red, where the tree it checks keeps no allowed separators", () => {
		const result = inspect({}, { checkOptions: { defaults: false } });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: scripts/check/texts/settings.mjs: the list of allowed separators is missing",
			),
		);
		assert.equal(
			result.last,
			"texts: 0 lists of allowed separators read, 1 finding",
		);
	});

	it("holds the sites on the list the checked tree keeps, without --dry", () => {
		const pageText =
			'<html><body><h1 data-label="a.b">Costs nothing</h1></body></html>';
		const result = inspect(buildTreeWithRecords(pageText, undefined, {}));

		assert.equal(result.code, 1);
		assert.match(result.last, EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN);
	});

	it("finds a site named that is no app, with or without --dry", () => {
		for (const args of [["cloudsop"], ["cloudsop", "--dry"]]) {
			const result = inspect({ "src/cloudsoup/x.mjs": "// x\n" }, { args });
			assert.equal(result.code, 1, args.join(" "));
			assert.ok(
				result.lines.includes(
					"texts: cloudsop: the site named is no app of the repository",
				),
				args.join(" "),
			);
		}
	});

	it("ends red, naming the reason, where a held site has no built page", () => {
		const result = inspect(
			{
				"src/cloudsoup/x.mjs": "// x\n",
				"scripts/check/texts/settings.mjs": [soupRow],
			},
			{ args: ["cloudsoup", "--dry"] },
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: read no pages: a held site has no built page (build the site)",
			),
		);
	});

	it("ends red where the pages of a held site hold no visible text", () => {
		const result = inspect(
			{
				"dist/cloudsoup/index.html": "<html><body></body></html>",
				"scripts/check/texts/settings.mjs": [soupRow],
			},
			{ args: ["cloudsoup", "--dry"] },
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"texts: read no text nodes: the pages of a held site hold no visible text",
			),
		);
	});
});

it("ignores unmarked prose in another product when selecting one product", () => {
	const root = buildTreeWithRecords(
		'<h1 data-label="a.b">Title</h1><i class="sep">·</i>',
		undefined,
		{
			"src/cloudsunset/build/config.mjs": {},
			"dist/cloudsunset/index.html": "<p>Other product prose</p>",
		},
	);
	const scoped = inspect(root, { args: ["cloudsoup", "--dry"] });
	assert.equal(scoped.code, 0, scoped.lines.join("\n"));
	assert.match(scoped.last, TRAILING_0_FINDINGS_IN_CLOUDSOUP_PATTERN);
	const all = inspect(root, { args: ["--dry"] });
	assert.equal(all.code, 1, all.stderr);
	assert.match(
		all.lines.join("\n"),
		CLOUDSUNSET_INDEX_HTML_OTHER_PRODUCT_PROSE_PATTERN,
	);
});

it("checks the reader's text and skips review cases in a dry review check", () => {
	const root = buildTreeWithRecords(
		'<h1 data-label="a.b">Title</h1>',
		undefined,
		{
			"scripts/check/texts/settings.mjs": [],
			"dist/cloudsoup/review-cases.html": "<p>Unmarked review case</p>",
		},
	);

	for (const { args, selectedScope } of [
		{
			args: ["cloudsoup", "--dry", "--review-build"],
			selectedScope: " in cloudsoup",
		},
		{
			args: ["--review-build", "--dry", "cloudsoup"],
			selectedScope: " in cloudsoup",
		},
		{ args: ["--dry", "--review-build"], selectedScope: "" },
	]) {
		const result = inspect(root, { args });

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN);
		assert.ok(result.last.endsWith(`0 findings${selectedScope}`), result.last);
	}

	const published = inspect(root, { args: ["cloudsoup", "--dry"] });
	assert.equal(published.code, 1, published.stderr);
	assert.match(published.last, EXPECTED_1_SITES_HELD_2_PAGES_READ_PATTERN);
	assert.match(
		published.lines.join("\n"),
		REVIEW_CASES_HTML_UNMARKED_CASE_PATTERN,
	);
});
