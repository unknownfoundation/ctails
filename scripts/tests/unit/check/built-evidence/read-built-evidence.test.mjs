import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REVIEW_CASES_FILE } from "../../../../../src/shared/build/review-addresses.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import {
	checkPlants,
	readBuiltCheckContext,
	readDist,
	readParts,
	runBuilt,
} from "../../../../check/built-evidence/read-built-evidence.mjs";
import { CHECK_POLICIES } from "../../../../check/check-policies/read-check-policy.mjs";
import { runTexts } from "../../../../check/texts/texts.mjs";
import { buildBuiltCheckValues } from "../../../../shared/testing/fixtures/built-check-values.mjs";

const UNREADABLE_SOUP_SCRIPT_PATTERN =
	/^NOREAD dist\/cloudsoup\/later\/invalid\.js:/;

const EXPECTED_1_PAGES_READ_PARTS_2_ENTRIES_PATTERN =
	/1 pages read, 1 parts read, 2 entries read/;

const EMPTY_BUILT_EVIDENCE_FINDING_PATTERN =
	/0 sites held, 0 pages read, 0 entries read, 1 finding/;

const SOUP_DELIVERY_FINDINGS_PATTERN =
	/2 delivery files read, 3 findings in cloudsoup/;

const EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN = /1 sites held, 1 pages read/;

const inspectReviewText = (files, { args }) => {
	const { context, readers } = buildBuiltCheckValues(files, { args });
	const report = runTexts(context, readers);
	return collectSingleCheck("texts", report);
};

const PAGE = "<p>x</p>";

const runPlant = (name, expect, extra = {}) => ({
	name,
	pages: { "index.html": PAGE },
	expect,
	...extra,
});

const checkGiving =
	(...findings) =>
	() => ({ findings, counts: {} });

describe("prove", () => {
	it("has no failure where each plant gives the findings it expects", () => {
		assert.deepEqual(
			checkPlants(
				[runPlant("red", ["bad thing"]), runPlant("green", [])],
				({ pages }) => ({
					findings: pages[0].path.includes("red") ? ["a bad thing here"] : [],
					counts: {},
				}),
			),
			[],
		);
	});

	it("names an expected finding the judge does not give", () => {
		assert.deepEqual(
			checkPlants([runPlant("red", ["bad thing"])], checkGiving()),
			['plant "red": no finding holds "bad thing"'],
		);
	});

	it("names a finding no expectation holds", () => {
		assert.deepEqual(
			checkPlants(
				[runPlant("red", ["bad thing"])],
				checkGiving("a bad thing", "another thing"),
			),
			['plant "red": a finding no plant expects: another thing'],
		);
	});

	it("names a finding on a plant that expects none", () => {
		assert.deepEqual(
			checkPlants([runPlant("green", [])], checkGiving("surprise")),
			['plant "green": a finding no plant expects: surprise'],
		);
	});

	it("gives the judge each page by the plant’s label, with the plant’s context and input", () => {
		let given;

		checkPlants(
			[runPlant("red", [], { context: { c: 1 }, input: { allowed: ["x"] } })],
			(input) => {
				given = input;

				return { findings: [], counts: {} };
			},
		);
		assert.equal(given.pages[0].path, 'plant "red" index.html');
		assert.deepEqual(given.context, { c: 1 });
		assert.deepEqual(given.allowed, ["x"]);
	});
});

it("requires a distinct actual finding per expected occurrence", () => {
	assert.deepEqual(
		checkPlants(
			[runPlant("overlap", ["bad", "bad thing"])],
			checkGiving("bad thing"),
		),
		['plant "overlap": no finding holds "bad thing"'],
	);
	assert.deepEqual(
		checkPlants(
			[runPlant("extra", ["bad"])],
			checkGiving("bad one", "bad two"),
		),
		['plant "extra": a finding no plant expects: bad two'],
	);
	assert.deepEqual(
		checkPlants(
			[runPlant("distinct", ["bad", "bad thing"])],
			checkGiving("bad thing", "bad detail"),
		),
		[],
	);
});

const buildEvidenceContext = (files = {}, args = [], linkedPaths) => {
	const { context, readers } = buildBuiltCheckValues(files, {
		args,
		linkedPaths,
		includeSourceCounts: true,
	});
	return { ...context, ...readers };
};

it("reads the product page and its linked shared text once and skips the review page", () => {
	const checkContext = buildEvidenceContext({
		"dist/cloudsoup/index.html":
			'<link rel="stylesheet" href="../shared/view.css"><script src="page.js"></script>',
		"dist/cloudsoup/review-cases.html": PAGE,
		"dist/cloudsoup/page.js": "const page = true;",
		"dist/cloudsoup/cover.png": "Binary image",
		"dist/shared/view.css": "p { color: red; }",
		"dist/shared/unused.js": "const unused = true;",
	});
	const result = readDist("cloudsoup", checkContext, { reviewBuild: true });

	assert.ok(result, "the reader returns pages and assets");
	assert.deepEqual(
		result.pages.map(({ path, kind }) => [path, kind]),
		[["dist/cloudsoup/index.html", "html"]],
	);
	assert.deepEqual(
		result.assets.map(({ path, kind }) => [path, kind]),
		[
			["dist/cloudsoup/page.js", "js"],
			["dist/shared/view.css", "css"],
		],
	);
});

it("reads product and family locale keys, supplements and the product's credit record", () => {
	const checkContext = buildEvidenceContext({
		"src/cloudsoup/locales/site.json": {
			heading: "Storage",
			nested: { caption: "Choose storage" },
		},
		"src/shared/locales/site.json": {
			heading: "Cloud services",
			action: "Open",
		},
		"src/cloudsoup/supplements/notes.json": { values: { caption: "Product" } },
		"src/shared/supplements/notes.json": { values: { caption: "Family" } },
		"src/shared/supplements/aside.json": { values: { caption: "Shared" } },
		"src/cloudsoup/config/records/index.schema.json": { type: "object" },
		"src/cloudsoup/config/records/index.mjs": {
			aws: { copyright: "Copyright" },
		},
	});
	const reader = readBuiltCheckContext("cloudsoup", checkContext);

	assert.ok(reader, "the check receives its product's record reader");
	assert.equal(reader.readWord("site.heading"), "Storage");
	assert.equal(reader.readWord("site.action"), "Open");
	assert.equal(reader.readWord("site.nested.caption"), "Choose storage");
	assert.equal(reader.readWord("site.heading.detail"), undefined);
	assert.equal(reader.readWord("site.toString"), undefined);
	assert.deepEqual(reader.readSupplement("notes#caption"), {
		found: true,
		value: "Product",
	});
	assert.deepEqual(reader.readSupplement("aside#caption"), {
		found: true,
		value: "Shared",
	});
	assert.deepEqual(reader.readSupplement("notes"), {
		found: true,
		value: { caption: "Product" },
	});
	assert.deepEqual(reader.readSupplement("missing#caption"), {
		found: false,
		why: 'no supplement "missing" in src/cloudsoup/supplements/ or src/shared/supplements/',
	});
	assert.deepEqual(reader.readSupplement("#caption"), {
		found: false,
		why: 'no supplement "" in src/cloudsoup/supplements/ or src/shared/supplements/',
	});
	assert.deepEqual(reader.readAwsCredits("cloudsoup"), {
		copyright: "Copyright",
	});
	assert.deepEqual(reader.readAwsCredits("unknown"), {});
	assert.deepEqual(reader.readAwsCredits(undefined), {});
});

it("reads declared part registrations and reports missing, invalid and empty parts", () => {
	const out = "cloudsoup/later";
	const checkContext = buildEvidenceContext();
	const findings = [];
	const context = {};
	const parts = {
		out,
		files: ["rows", "missing", "blank", "invalid"].map((name) => ({ name })),
	};
	const assets = [
		{
			path: `dist/${out}/rows.js`,
			text: 'window.CTales.parts.register("rows", "<p>Storage</p>");',
		},
		{
			path: `dist/${out}/blank.js`,
			text: 'window.CTales.parts.register("blank", " ");',
		},
		{ path: `dist/${out}/invalid.js`, text: "const unattached = true;" },
	];
	const result = readParts("cloudsoup", assets, {
		markup: ({ content }) => [{ at: "caption", html: content }],
		partChecks: { checkContext, context, findings },
		buildSettings: { parts },
	});

	assert.equal(result.count, 1);
	assert.deepEqual([...result.registrations.keys()], [`dist/${out}/rows.js`]);
	assert.deepEqual(
		result.documents.map(({ path, file }) => [path, file]),
		[[`dist/${out}/rows.js#caption`, `dist/${out}/rows.js`]],
	);
	assert.deepEqual(findings.slice(0, 2), [
		`NOREAD dist/${out}/missing.js: missing built registration`,
		`NOREAD dist/${out}/blank.js: part holds missing or empty markup`,
	]);
	assert.match(findings[2], UNREADABLE_SOUP_SCRIPT_PATTERN);
});

it("uses the part declaration's source address for an invalid list and permits absence", () => {
	const checkContext = buildEvidenceContext();
	const findings = [];
	const options = {
		markup: () => [],
		partChecks: { checkContext, context: {}, findings },
	};
	const empty = { count: 0, documents: [], registrations: new Map() };

	assert.deepEqual(readParts("cloudsoup", [], options), empty);
	assert.deepEqual(findings, []);
	assert.deepEqual(
		readParts("cloudsoup", [], {
			...options,
			buildSettings: { parts: { out: "cloudsoup/parts", files: [] } },
		}),
		empty,
	);
	assert.deepEqual(findings, [
		"NOREAD src/cloudsoup/build/config.mjs: invalid parts declaration",
	]);
});

const checkFixturePages = ({ pages }) => ({
	findings: pages.flatMap(({ path, text }) =>
		text?.includes("Unmarked") ? [`${path}: unmarked text`] : [],
	),
	counts: { entries: pages.length },
});

const runEvidence = (checkContext, options = {}) =>
	runBuilt({
		checkContext,
		readPolicy: checkContext.readPolicy,
		readSettings: checkContext.readSettings,
		check: "evidence",
		plants: [runPlant("control", [])],
		checkPages: checkFixturePages,
		units: [["entries", "no page or part to check"]],
		...options,
	});

it("reports malformed scope, unknown sites and repeated sites from the owning policy", () => {
	const policy = {
		...CHECK_POLICIES,
		scopes: { evidence: "evidence/scope.mjs" },
	};
	const path = "scripts/check/evidence/scope.mjs";
	const files = { "dist/cloudsoup/index.html": PAGE };
	const check = (scopeFiles) =>
		runEvidence(buildEvidenceContext({ ...files, ...scopeFiles }), {
			policy,
		});

	assert.equal(
		check({}).lines[0],
		`evidence: ${path}: the list of the sites the check holds is missing`,
	);
	assert.equal(
		check({ [path]: [42] }).lines[0],
		`evidence: ${path}: is not a list of site names`,
	);
	assert.equal(check({ [path]: ["cloudsoup"] }).code, 0);
	assert.deepEqual(check({ [path]: ["absent", "absent"] }).lines.slice(0, -1), [
		"evidence: absent: no built page (build the site)",
		"evidence: absent: no built page (build the site)",
		"evidence: read no entries: no page or part to check",
		"evidence: read no pages: a held site has no built page (build the site)",
		`evidence: ${path}: lists "absent" twice`,
		`evidence: ${path}: lists "absent", which is no app of the repository`,
		`evidence: ${path}: lists "absent", which is no app of the repository`,
	]);
});

it("adds page results and the exact counts from both held sites", () => {
	const checkContext = buildEvidenceContext({
		"dist/cloudsoup/index.html": PAGE,
		"dist/cloudsunset/index.html": "<p>Unmarked</p>",
	});
	const result = runEvidence(checkContext, {
		plants: [runPlant("missing finding", ["expected"])],
		checkResults: (results) => [
			"entries by site: " +
				results.map(({ counts }) => counts.entries).join(", "),
		],
	});

	assert.deepEqual(result, {
		code: 1,
		lines: [
			"evidence: dist/cloudsunset/index.html: unmarked text",
			"evidence: entries by site: 1, 1",
			'evidence: plant "missing finding": no finding holds "expected"',
			"evidence: 1 planted pages read, 2 sites held, 2 pages read, 2 entries read, 3 findings, 0 source files",
		],
	});
});

it("reports the pages and registrations a single held site passes to its judge", () => {
	const checkContext = buildEvidenceContext({
		"src/cloudsoup/build/config.mjs": {
			parts: {
				out: "cloudsoup/parts",
				files: [{ name: "rows", source: "input/rows.js" }],
			},
		},
		"dist/cloudsoup/index.html": PAGE,
		"dist/cloudsoup/parts/rows.js":
			'window.CTales.parts.register("rows", "<p>Storage</p>");',
	});
	const result = runEvidence(checkContext, {
		partMarkup: ({ content }) => [{ at: "caption", html: content }],
		checkResults: ([product]) => [
			`entries in Cloud Soup: ${product.counts.entries}`,
		],
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines.slice(0, -1), [
		"evidence: entries in Cloud Soup: 2",
	]);
	assert.match(
		result.lines.at(-1),
		EXPECTED_1_PAGES_READ_PARTS_2_ENTRIES_PATTERN,
	);
});

it("reports missing page evidence from both page and delivery judges", () => {
	const checkContext = buildEvidenceContext(
		{
			"src/cloudsoup/build/config.mjs": {},
			"dist/cloudsoup/view.js": "const view = true;",
		},
		["cloudsoup"],
	);
	const result = runEvidence(checkContext, {
		allSitesJudge: {
			plants: [],
			checkPages: ({ assets }) => ({
				findings: [],
				counts: { "delivery files": assets.length },
			}),
		},
	});

	assert.equal(result.code, 1);
	assert.deepEqual(result.lines.slice(0, -1), [
		"evidence: cloudsoup: no built page (build the site)",
		"evidence: cloudsoup: no delivered page (build the site)",
		"evidence: read no entries: no page or part to check",
		"evidence: read no pages: a held site has no built page (build the site)",
	]);
});

it("reports an explicitly empty scope and distinguishes a missing site from empty discovery", () => {
	const empty = runEvidence(buildEvidenceContext(), {
		emptyScope: "no products discovered",
	});
	const absent = runEvidence(buildEvidenceContext({}, ["absent"]), {
		emptyScope: "no products discovered",
	});

	assert.equal(empty.lines[0], "evidence: no products discovered");
	assert.deepEqual(absent.lines.slice(0, -1), [
		"evidence: absent: the site named is no app of the repository",
	]);
	assert.match(empty.lines.at(-1), EMPTY_BUILT_EVIDENCE_FINDING_PATTERN);
});

it("checks a selected product's nested delivery and the shared files", () => {
	const checkContext = buildEvidenceContext(
		{
			"dist/cloudsoup/nested/index.html": PAGE,
			"dist/cloudsoup/review-cases.html": PAGE,
			"dist/cloudsoup/image.png": "Binary image",
			"dist/cloudsunset/index.html": "<p>Unmarked</p>",
			"dist/shared/style.css": "p { color: red; }",
			"dist/shared/link.css": "p { color: red; }",
			"dist/index.html": "<p>Unmarked</p>",
		},
		["cloudsoup", "--review-build"],
		new Set(["dist/shared/link.css"]),
	);
	const result = runEvidence(checkContext, {
		allSitesJudge: {
			plants: [],
			checkPages: ({ pages, assets }) => {
				const paths = [...pages, ...assets].map(
					({ path, kind }) => `${path} (${kind})`,
				);

				return { findings: paths, counts: { "delivery files": paths.length } };
			},
		},
	});

	assert.deepEqual(result.lines.slice(0, -1), [
		"evidence: NOREAD dist/shared/link.css: could not read delivery file (not a regular file)",
		"evidence: dist/cloudsoup/nested/index.html (html)",
		"evidence: dist/shared/style.css (css)",
	]);
	assert.match(result.lines.at(-1), SOUP_DELIVERY_FINDINGS_PATTERN);
});

const soup = "dist/cloudsoup/index.html";

it("skips review-case text in a review build and still checks the reader's page", () => {
	const text = "Untranslated sample word";
	const review = `dist/cloudsoup/${REVIEW_CASES_FILE}`;
	const local = '<p data-label="sample.heading">A reader heading</p>';
	const buildPageMarkup = (body) => `<html><body>${body}</body></html>`;
	const check = (readerPage, flags) =>
		inspectReviewText(
			{
				"src/cloudsoup/build/config.mjs": {},
				"src/cloudsoup/locales/sample.json": { heading: "A reader heading" },
				"scripts/check/texts/settings.mjs": [],
				[soup]: buildPageMarkup(readerPage),
				[review]: buildPageMarkup(`<p>${text}</p>`),
			},
			{ args: ["cloudsoup", "--check=texts", ...flags] },
		);
	const clean = check(local, ["--review-build"]);

	assert.equal(clean.code, 0, clean.lines.join("\n"));
	assert.equal(clean.last, "all: 1 checks run, 0 failed");
	assert.ok(
		clean.lines.some((line) =>
			EXPECTED_1_SITES_HELD_PAGES_READ_PATTERN.test(line),
		),
	);

	const readerFinding = check(`${local}<p>${text}</p>`, ["--review-build"]);

	assert.equal(readerFinding.code, 1, readerFinding.lines.join("\n"));
	assert.equal(readerFinding.last, "all: 1 checks run, 1 failed");
	assert.deepEqual(
		readerFinding.lines.filter((line) => line.startsWith("texts: dist/")),
		[
			`texts: ${soup}:1: the text "${text}" lies in no element marked data-label, data-field, data-supplement`,
		],
	);

	const published = check(local, []);

	assert.equal(published.code, 1, published.lines.join("\n"));
	assert.deepEqual(
		published.lines.filter((line) => line.startsWith("texts: dist/")),
		[
			`texts: ${review}:1: the text "${text}" lies in no element marked data-label, data-field, data-supplement`,
		],
	);
});
