import { posix } from "node:path";
import { describe, it } from "node:test";
import { buildBuiltCheckValues } from "../../../../shared/testing/fixtures/built-check-values.mjs";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import assert from "node:assert/strict";
import { checkPagesWorkflow, runLaws } from "../../../../check/laws/laws.mjs";

const SOUP_TARGET_FINDING_SUMMARY_PATTERN =
	/2 targets read, 1 delivery files read, 1 finding in cloudsoup$/;

const MALFORMED_PAGES_WORKFLOW_PATTERN =
	/^\.github\/workflows\/pages\.yml: Flow sequence .* end with a \] at line 1/;

const CLEAN_LAW_PLANT_SUMMARY_PATTERN =
	/^laws: \d+ planted pages read, 0 sites held, 0 pages read, 0 scanned files read, 0 scanned texts read, 0 targets read, 0 delivery files read, 0 findings$/;

const SOUP_CLEAN_LAW_SUMMARY_PATTERN =
	/1 sites held, 1 pages read, 2 scanned files read, 1 scanned texts read, 0 targets read, 2 delivery files read, 0 findings in cloudsoup$/;

const LAW_TEXT_FINDING_SUMMARY_PATTERN =
	/1 sites held, 1 pages read, 1 scanned files read, 3 scanned texts read, 0 targets read, 1 delivery files read, 1 finding$/;

const LEADING_LAWS_CLOUDFOREST_FAMILY_PATTERN =
	/^laws: (?:cloudforest|family):/;

const CLEAN_FIVE_DELIVERY_FILES_PATTERN =
	/1 sites held, 1 pages read, .*5 delivery files read, 0 findings$/;

const LEADING_LAWS_CLOUDFOREST_FAMILY_SHARED_PATTERN =
	/^laws: (?:cloudforest|family|shared):/;

const FOREST_LAW_FINDING_SUMMARY_PATTERN =
	/1 sites held, 1 pages read, .*1 delivery files read, 1 finding in cloudforest$/;

const DIST_CLOUDFOREST_INDEX_HTML_1_PRICE_PATTERN =
	/dist\/cloudforest\/index\.html:1:.*price/;

const CLEAN_TEXT_LAW_SUMMARY_PATTERN =
	/1 sites held, 1 pages read, 1 scanned files read, 3 scanned texts read, 0 targets read, 1 delivery files read, 0 findings$/;

const SOUP_CLEAN_TARGET_SUMMARY_PATTERN =
	/2 targets read, 1 delivery files read, 0 findings in cloudsoup$/;

const FOREST_DELIVERY_ONLY_SUMMARY_PATTERN =
	/0 sites held, 0 pages read, .*1 delivery files read, 0 findings in cloudforest$/;

const ROOT_PATH_PATTERN = /root path/;

const OUTSIDE_THE_DELIVERY_PREFIX_PATTERN = /outside the delivery prefix/;

const MISSING_DATA_PART_LIST_PATTERN = /missing data-part-list/;

const MISSING_DATA_BOARD_VIEWS_PATTERN = /missing data-board-views/;

const DATA_BOARD_VIEWS_MUST_NAME_PATTERN = /data-board-views must name/;

const CLEAN_DELIVERY_ONLY_SUMMARY_PATTERN =
	/0 sites held, 0 pages read, .*2 delivery files read, 0 findings/;

const workflow = [
	"jobs:",
	"  build:",
	"    steps:",
	"      - name: Fetch sources",
	`        uses: actions/checkout@${"a".repeat(40)} # v4.4.0`,
	"      - name: Install dependencies",
	"        run: npm ci",
	"      - name: Check version",
	'        run: npm run release:version-raised -- "$PREVIOUS_COMMIT"',
	"      - name: Check site",
	"        run: npm run check",
	"      - name: Report the design system",
	"        run: npm run report:design-system",
	"      - name: Build for review",
	"        env:",
	'          SITE_REVIEW_ADDRESSES: "1"',
	"        run: npm run build",
	"      - name: Check review build",
	"        env:",
	'          SITE_REVIEW_ADDRESSES: "1"',
	"        run: npm run check:review-build",
	"      - name: Build for publication",
	"        env:",
	'          SITE_REVIEW_ADDRESSES: "0"',
	"        run: npm run build",
	"      - name: Upload the publication",
	`        uses: actions/upload-pages-artifact@${"b".repeat(40)} # v3.0.1`,
	"        with:",
	"          path: dist",
].join("\n");

it("accepts named ordinary and review checks followed by a plain publication build", () => {
	assert.deepEqual(checkPagesWorkflow(workflow, "dist"), []);
});

it("reports YAML syntax errors before inspecting jobs", () => {
	const findings = checkPagesWorkflow("jobs: [", "dist");
	assert.ok(Array.isArray(findings));
	assert.equal(findings.length, 1);
	assert.match(findings[0], MALFORMED_PAGES_WORKFLOW_PATTERN);
});

const ACTION_FINDING =
	"build step 1 needs an exact action revision and its version comment";

const RELEASE_ORDER =
	"run the ordinary checks, the design-system report, review build, review checks and a plain build in order before uploading";

const REPORT_UNCONDITIONAL =
	"run npm run report:design-system unconditionally so that its failure fails the build job";

const REPORT_STEP =
	"      - name: Report the design system\n        run: npm run report:design-system\n";

for (const [title, source, finding] of [
	["an unpinned action", workflow.replace(/a{40}/, "latest"), ACTION_FINDING],
	[
		"a pinned action without the version",
		workflow.replace(" # v4.4.0", ""),
		ACTION_FINDING,
	],
	[
		"a job without steps",
		`${workflow}\n  probe: {}`,
		"probe needs a list of steps",
	],
	[
		"an unnamed deploy step",
		`${workflow}\n  deploy:\n    steps:\n      - id: deployment\n        uses: actions/deploy-pages@${"c".repeat(40)} # v4.0.5`,
		"deploy step 1 needs a name",
	],
	[
		"a blank step name",
		workflow.replace("name: Build for review", 'name: "  "'),
		"build step 6 needs a name",
	],
	[
		"an extra unit suite in CI",
		workflow.replace(
			"      - name: Build for review",
			"      - name: Test units\n        run: npm test -- unit\n      - name: Build for review",
		),
		RELEASE_ORDER,
	],
	[
		"an extra script suite in CI",
		workflow.replace(
			"      - name: Build for review",
			"      - name: Test scripts\n        run: npm run test:scripts\n      - name: Build for review",
		),
		RELEASE_ORDER,
	],
	[
		"an extra integration suite in CI",
		workflow.replace(
			"      - name: Check review build",
			"      - name: Test integration\n        run: npm test -- integration\n      - name: Check review build",
		),
		RELEASE_ORDER,
	],
	[
		"a disabled design-system report",
		workflow.replace(REPORT_STEP, `${REPORT_STEP}        if: false\n`),
		REPORT_UNCONDITIONAL,
	],
	[
		"a design-system report that tolerates failure",
		workflow.replace(
			REPORT_STEP,
			`${REPORT_STEP}        continue-on-error: true\n`,
		),
		REPORT_UNCONDITIONAL,
	],
	[
		"a design-system report that runs on a condition",
		workflow.replace(
			REPORT_STEP,
			`${REPORT_STEP}        if: github.event_name == 'push'\n`,
		),
		REPORT_UNCONDITIONAL,
	],
	[
		"a build job that tolerates failure",
		workflow.replace("  build:\n", "  build:\n    continue-on-error: true\n"),
		REPORT_UNCONDITIONAL,
	],
	[
		"a missing design-system report",
		workflow.replace(REPORT_STEP, ""),
		RELEASE_ORDER,
	],
	[
		"the full test gate in place of the ordinary check",
		workflow.replace("npm run check\n", "npm test -- all\n"),
		RELEASE_ORDER,
	],
	[
		"an extra Forest matrix in CI",
		workflow.replace(
			"      - name: Build for publication",
			"      - name: Play the Forest matrix\n        run: node scripts/report/played-games/played-games.mjs --matrix --games=1\n      - name: Build for publication",
		),
		RELEASE_ORDER,
	],
	[
		"review checks on an ordinary build",
		workflow.replace(
			'SITE_REVIEW_ADDRESSES: "1"',
			'SITE_REVIEW_ADDRESSES: "0"',
		),
		RELEASE_ORDER,
	],
	[
		"review checks without the review mode",
		workflow.replace(
			'          SITE_REVIEW_ADDRESSES: "1"\n        run: npm run check:review-build',
			'          SITE_REVIEW_ADDRESSES: "0"\n        run: npm run check:review-build',
		),
		RELEASE_ORDER,
	],
	[
		"a missing review check",
		workflow.replace("npm run check:review-build", "npm run check"),
		RELEASE_ORDER,
	],
	[
		"a review build in place of the publication build",
		workflow.replace(
			'SITE_REVIEW_ADDRESSES: "0"',
			'SITE_REVIEW_ADDRESSES: "1"',
		),
		RELEASE_ORDER,
	],
	[
		"upload without a final build",
		workflow.replace(
			'      - name: Build for publication\n        env:\n          SITE_REVIEW_ADDRESSES: "0"\n        run: npm run build\n',
			"",
		),
		RELEASE_ORDER,
	],
	[
		"an upload from another folder",
		workflow.replace("path: dist", "path: ."),
		"upload the checked distribution folder dist",
	],
]) {
	it(`reports ${title}`, () => {
		assert.deepEqual(checkPagesWorkflow(source, "dist"), [
			`.github/workflows/pages.yml: ${finding}`,
		]);
	});
}

for (const [thrown, reason] of [
	[
		new Error("stylesheet decoder did not finish"),
		"stylesheet decoder did not finish",
	],
	["build failure", "build failure"],
	[Object.create(null), "the thrown value could not be formatted"],
]) {
	it(`reports a judge failure as ${reason}`, () => {
		const { context, readers } = buildBuiltCheckValues({});
		assert.deepEqual(
			runLaws([], {
				readContext: () => context,
				readSettings: readers.readSettings,
				judgeLaws: () => {
					throw thrown;
				},
			}),
			{
				code: 1,
				lines: [`laws: check could not finish: ${reason}`, "laws: 1 finding"],
			},
		);
	});
}

const inspectLaws = (files, { args = [] } = {}) => {
	const policy = "scripts/check/laws/settings.mjs";
	const { context, readers } = buildBuiltCheckValues(
		{ [policy]: [], ...files },
		{ args },
	);
	const result = runLaws(args, {
		readContext: () => ({ ...context, readPolicy: readers.readPolicy }),
		readSettings: readers.readSettings,
	});
	return { ...result, last: result.lines.at(-1), stderr: "" };
};

const inspectAggregateLaws = (files, { args = [] } = {}) => {
	const result = inspectLaws(files, { args });
	return { ...collectSingleCheck("laws", result), stderr: "" };
};

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The callback registers independently scoped law cases.
describe("laws check", () => {
	it("passes a text-sized source and exits 1 when a standalone button loses one pixel", () => {
		const page =
			'<p><q>A passage</q> <a href="#q" style="font-size: 1rem">source</a></p><button>Open</button>';
		const check = (height) =>
			inspectLaws(
				{
					"dist/cloudsoup/index.html": `<style>button { min-height: ${height}px }</style>${page}`,
				},
				{ args: ["cloudsoup", "--dry"] },
			);
		const full = check(44);

		assert.equal(full.code, 0);
		assert.match(full.last, SOUP_CLEAN_TARGET_SUMMARY_PATTERN);

		const short = check(43);

		assert.equal(short.code, 1);
		assert.match(short.last, SOUP_TARGET_FINDING_SUMMARY_PATTERN);
		assert.ok(
			short.lines.some((line) =>
				line.includes("button block target is below 44px"),
			),
		);
	});

	it("is green with the list of held sites empty, says it held no site and has read its planted pages", () => {
		const result = inspectLaws({});

		assert.equal(result.code, 0);
		assert.match(result.last, CLEAN_LAW_PLANT_SUMMARY_PATTERN);
	});

	it("counts the files and texts it scanned on a site read by --dry, and finds a price", () => {
		const page =
			'<html><head><link rel="stylesheet" href="../a.css"></head><body><p data-label="a.b">Fine</p></body></html>';
		const files = {
			"dist/cloudsoup/index.html": page,
			"dist/cloudsoup/a.css": ".a { color: red }",
		};
		const green = inspectLaws(files, {
			args: ["cloudsoup", "--dry"],
		});

		assert.equal(green.code, 0);
		assert.match(green.last, SOUP_CLEAN_LAW_SUMMARY_PATTERN);

		const red = inspectLaws(
			{
				...files,
				"dist/cloudsoup/index.html": page.replace("Fine", "From $5"),
			},
			{ args: ["cloudsoup", "--dry"] },
		);

		assert.equal(red.code, 1);
		assert.ok(
			red.lines.some((line) =>
				line.includes('the text "From $5" holds a price'),
			),
		);
	});

	const path = "dist/cloudballoon/index.html";
	const held = { "scripts/check/laws/settings.mjs": ["cloudballoon"] };
	const reveal = "<span>$</span><span>25</span>";
	const neighbours =
		'<p data-supplement="currency"><span>$</span></p>\n<p data-supplement="amount"><span>25</span></p>';

	it("keeps price pieces in separate marked paragraphs independent", () => {
		const green = inspectAggregateLaws(
			{
				...held,
				[path]: `<p data-supplement="total">25 units</p>\n${neighbours}`,
			},
			{ args: ["--check=laws"] },
		);

		assert.equal(green.code, 0);
		assert.ok(
			green.lines.some((line) => CLEAN_TEXT_LAW_SUMMARY_PATTERN.test(line)),
		);
		assert.equal(green.last, "all: 1 checks run, 0 failed");
	});

	it("reconstructs a price across inline children of a marked paragraph", () => {
		const red = inspectAggregateLaws(
			{
				...held,
				[path]: `<p data-supplement="total">${reveal}</p>\n${neighbours}`,
			},
			{ args: ["--check=laws"] },
		);

		assert.equal(red.code, 1, red.lines.join("\n"));
		assert.deepEqual(
			red.lines.filter((line) => line.includes("holds a price")),
			[`laws: ${path}:1: the text "$25" holds a price`],
		);
		assert.ok(
			red.lines.some((line) => LAW_TEXT_FINDING_SUMMARY_PATTERN.test(line)),
		);
		assert.equal(red.last, "all: 1 checks run, 1 failed");
	});

	it("ends red, naming the reason, where a held site has no built file", () => {
		const result = inspectLaws(
			{ "src/cloudsoup/x.mjs": "// x\n" },
			{ args: ["cloudsoup", "--dry"] },
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"laws: read no pages: a held site has no built page (build the site)",
			),
		);
		assert.ok(
			result.lines.includes(
				"laws: read no scanned files: a held site has no built page, stylesheet or script",
			),
		);
	});

	it("holds only the delivery law on an unheld site and the family root page", () => {
		const files = {
			"scripts/check/laws/settings.mjs": ["cloudsoup"],
			"dist/cloudsoup/index.html": "<p>Fine</p>",
			"dist/cloudforest/review-scope.html":
				'<p>From $5</p><img src="https://example.test/image.svg">',
			"dist/review-root.html": '<a href="/root-page">Read</a>',
		};
		const result = inspectAggregateLaws(files, {
			args: ["--check=laws"],
		});

		assert.equal(result.code, 1);
		assert.deepEqual(
			result.lines.filter((line) =>
				LEADING_LAWS_CLOUDFOREST_FAMILY_PATTERN.test(line),
			),
			[
				"laws: family: dist/review-root.html:1: root path /root-page; use a relative address",
			],
		);
		assert.equal(result.last, "all: 1 checks run, 1 failed");
	});

	it("holds delivery files of unheld sites, unreferenced shared files and the root page through all", () => {
		const homePath = posix.join("/", "home", "reader", "project");
		const files = {
			"scripts/check/laws/settings.mjs": ["cloudsoup"],
			"dist/cloudsoup/index.html": "<p>Fine</p>",
			"dist/cloudforest/index.html": "<p>From $5</p>",
			"dist/cloudforest/deferred.js": 'import "./local.js";',
			"dist/shared/later.mjs": 'fetch("record.json");',
			"dist/index.html": '<a href="./cloudforest/">Read</a>',
		};
		const green = inspectAggregateLaws(files, {
			args: ["--check=laws"],
		});

		assert.equal(green.code, 0, green.lines.join("\n"));
		assert.match(
			green.lines.find(
				(line) =>
					line.startsWith("laws: ") && line.includes("delivery files read"),
			),
			CLEAN_FIVE_DELIVERY_FILES_PATTERN,
		);

		const red = inspectAggregateLaws(
			{
				...files,
				"dist/cloudforest/deferred.js": 'import "example";',
				"dist/shared/later.mjs": 'fetch("/record.json");',
				"dist/index.html": `<p>${homePath}</p>`,
			},
			{ args: ["--check=laws"] },
		);

		assert.equal(red.code, 1, red.lines.join("\n"));
		assert.deepEqual(
			red.lines.filter((line) =>
				LEADING_LAWS_CLOUDFOREST_FAMILY_SHARED_PATTERN.test(line),
			),
			[
				"laws: cloudforest: dist/cloudforest/deferred.js:1: bare package specifier example; keep packages out of delivered files",
				`laws: family: dist/index.html:1: machine path ${homePath}; keep machine folders out of delivered files`,
				"laws: shared: dist/shared/later.mjs:1: root path /record.json; use a relative address",
			],
		);
		assert.equal(red.last, "all: 1 checks run, 1 failed");
	});
});

describe("delivery addresses for deferred scripts", () => {
	const list = "parts.0123456789abcdef.js";
	const views = "board-views.0123456789abcdef.js";
	const renderSearch = (address = "") =>
		`<div id="drop" data-part="search-index" ${address}></div>`;
	const renderTable = (address = "") =>
		`<html ${address}><body><section id="table"></section></body></html>`;
	const renderBalloon = (address = "") =>
		`<html data-product="cloudballoon" ${address}></html>`;

	for (const [title, product, path, html, expected] of [
		[
			"accepts Soup search on a nested page",
			"cloudsoup",
			"area/index.html",
			renderSearch(`data-part-list="../parts/${list}"`),
		],
		[
			"accepts a Balloon quiz page with the published part list",
			"cloudballoon",
			"index.html",
			renderBalloon(`data-part-list="parts/${list}"`),
		],
		[
			"accepts a Forest table with both published scripts",
			"cloudforest",
			"index.html",
			renderTable(`data-part-list="parts/${list}" data-board-views="${views}"`),
		],
		[
			"rejects a root-relative part list",
			"cloudsoup",
			"index.html",
			renderSearch(`data-part-list="/cloudsoup/parts/${list}"`),
			new RegExp(ROOT_PATH_PATTERN),
		],
		[
			"rejects a part list outside the project prefix",
			"cloudsoup",
			"index.html",
			renderSearch(`data-part-list="../../cloudsoup/parts/${list}"`),
			new RegExp(OUTSIDE_THE_DELIVERY_PREFIX_PATTERN),
		],
		[
			"requires the part list on Soup's landing page",
			"cloudsoup",
			"index.html",
			renderSearch(),
			new RegExp(MISSING_DATA_PART_LIST_PATTERN),
		],
		[
			"requires the part list on a Balloon quiz page",
			"cloudballoon",
			"index.html",
			renderBalloon(),
			new RegExp(MISSING_DATA_PART_LIST_PATTERN),
		],
		[
			"rejects a root-relative board script",
			"cloudforest",
			"index.html",
			renderTable(
				`data-part-list="parts/${list}" data-board-views="/cloudforest/${views}"`,
			),
			new RegExp(ROOT_PATH_PATTERN),
		],
		[
			"requires the board script on a table page",
			"cloudforest",
			"index.html",
			renderTable(`data-part-list="parts/${list}"`),
			new RegExp(MISSING_DATA_BOARD_VIEWS_PATTERN),
		],
		[
			"requires the published board script",
			"cloudforest",
			"index.html",
			renderTable(
				`data-part-list="parts/${list}" data-board-views="parts/${list}"`,
			),
			new RegExp(DATA_BOARD_VIEWS_MUST_NAME_PATTERN),
		],
		[
			"accepts a Forest rules page without deferred scripts",
			"cloudforest",
			"rules/index.html",
			"<html><body></body></html>",
		],
	]) {
		it(title, () => {
			const root = {
				[`src/${product}/build/config.mjs`]: {
					parts: { out: `${product}/parts` },
					scripts: { deferred: { out: `${product}/board-views.js` } },
				},
				[`dist/${product}/${path}`]: html,
				[`dist/${product}/parts/${list}`]: "",
				[`dist/${product}/${views}`]: "",
			};
			const result = inspectLaws(root, { args: [product] });
			const output = [result.stderr, ...result.lines].join("\n");

			assert.equal(result.code, Number(Boolean(expected)), output);
			if (expected) assert.match(output, expected);
		});
	}
});

for (const product of ["cloudballoon", "cloudforest"]) {
	it(`runs delivery laws for ${product} in a focused check`, () => {
		const page = `dist/${product}/index.html`;
		const sibling = product === "cloudballoon" ? "cloudforest" : "cloudballoon";
		const check = (markup) =>
			inspectAggregateLaws(
				{
					"scripts/check/laws/settings.mjs": ["cloudsoup", "cloudsunset"],
					"src/cloudsoup/.keep": "",
					"src/cloudsunset/.keep": "",
					"dist/shared/local.css": ".discard { display: none; }",
					[`dist/${sibling}/index.html`]: '<img src="/sibling.svg">',
					[page]: markup,
				},
				{ args: ["--check=laws", product] },
			);
		const lawful = "<p>From $5</p>";
		const green = check(lawful);

		assert.equal(green.code, 0, green.lines.join("\n") + green.stderr);
		assert.match(green.lines.join("\n"), CLEAN_DELIVERY_ONLY_SUMMARY_PATTERN);
		assert.equal(green.last, "all: 1 checks run, 0 failed");

		const red = check(`${lawful}<img src="/picture.svg">`);

		assert.equal(red.code, 1, red.lines.join("\n") + red.stderr);
		assert.deepEqual(
			red.lines.filter((line) => line.includes("root path")),
			[
				`laws: ${product}: ${page}:1: root path /picture.svg; use a relative address`,
			],
		);
		assert.equal(red.last, "all: 1 checks run, 1 failed");
	});
}

it("runs delivery for a directly selected unheld product and adds static laws with dry mode", () => {
	const root = {
		"dist/cloudforest/index.html": "<p>From $5</p>",
	};
	const delivery = inspectLaws(root, { args: ["cloudforest"] });

	assert.equal(delivery.code, 0, delivery.lines.join("\n") + delivery.stderr);
	assert.match(delivery.last, FOREST_DELIVERY_ONLY_SUMMARY_PATTERN);

	const audit = inspectLaws(root, { args: ["cloudforest", "--dry"] });

	assert.equal(audit.code, 1, audit.lines.join("\n") + audit.stderr);
	assert.match(audit.last, FOREST_LAW_FINDING_SUMMARY_PATTERN);
	assert.match(
		audit.lines.join("\n"),
		DIST_CLOUDFOREST_INDEX_HTML_1_PRICE_PATTERN,
	);
});

it("names each held product with no built page even with a populated sibling", () => {
	const result = inspectLaws({
		"scripts/check/laws/settings.mjs": ["cloudsoup", "cloudforest"],
		"dist/cloudsoup/index.html": '<p data-label="a.b">Fine</p>',
		"src/cloudforest/.keep": "",
	});

	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.ok(
		result.lines.includes("laws: cloudforest: no built page (build the site)"),
	);
});

it("reports a missing delivery for an unheld product", () => {
	const result = inspectLaws(
		{ "src/cloudforest/.keep": "" },
		{ args: ["cloudforest"] },
	);

	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			"laws: cloudforest: no delivered page (build the site)",
		),
	);
});
