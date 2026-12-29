import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { runReviewAddresses } from "../../../../check/review-addresses.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import {
	INERT_INLINE_NOTE,
	expectInlineFinding,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";

const INDEX_HTML_READS_REVIEW_QUERY_PATTERN =
	/index\.html.*reads a review query/;

const INDEX_HTML_REVIEW_LINK_USES_PATTERN = /index\.html.*review link uses /;

const INDEX_HTML_REVIEW_LINK_USES_HERON_PATTERN =
	/index\.html.*review link uses heron/;

const APP_JS_READS_REVIEW_QUERY_PATTERN = /app\.js.*reads a review query/;

const PUBLIC_DATE_READER_PATTERN =
	/(new URLSearchParams\(location.search\)\.get\([\w$]+\.)day\)/;

const MISSING_PUBLISHED_PRODUCT_PATTERN = /missing published product/;

const MISSING_PUBLISHED_PAGE_PATTERN = /missing published page/;

const INDEX_HTML_4_REVIEW_LINK_USES_HERON_PATTERN =
	/index\.html:4: review link uses heron/;

const JSON_PROPERTY_NAME_PATTERN = /JSON|property name/;

const ELOOP_PATTERN = /ELOOP/;

const BALLOON_REVIEW_LINK_FINDING_PATTERN =
	/cloudballoon\/index\.html:1: review link uses search/;

const EXPECTED_1_SCRIPTS_READ_FINDING_PATTERN = /1 scripts read, 1 finding/;

const TRAILING_0_FINDINGS_IN_CLOUDBALLOON_PATTERN =
	/0 findings in cloudballoon$/;

const INDEX_HTML_1_REVIEW_LINK_USES_HERON_PATTERN =
	/index\.html:1: review link uses heron/;

const INDEX_HTML_UNEXPECTED_TOKEN_PATTERN = /index\.html.*Unexpected token/;

const readInlineReviewAddress = (html) => {
	const context = buildCheckValues(
		{
			"src/cloudballoon/page-registry.json": {
				pages: { "cloudballoon/index.html": { params: { state: "Review" } } },
				states: [],
			},
			"dist/cloudballoon/index.html": html,
		},
		"cloudballoon",
	);
	const report = runReviewAddresses(context, {
		hasBuiltFile: context.sources.exists,
	});
	assert.ok(report);
	return { ...report, last: report.lines.at(-1) };
};

const script = 'new URLSearchParams(location.search).has("state");';

const inlineFinding = /index\.html:2: reads a review query$/;

const inlineCount =
	/1 published pages read, 0 scripts read, 1 finding in cloudballoon$/;

it("published review addresses preserves the count beside an inert inline note", () => {
	const live = `<script type="  text/javascript  ">${script}</script>`;
	for (const firstLine of ["", INERT_INLINE_NOTE]) {
		const result = readInlineReviewAddress(`${firstLine}\n${live}`);
		expectInlineFinding(result, inlineCount, inlineFinding);
	}
});

it("publication skips a linked script body and checks a Unicode-padded type", () => {
	const result = readInlineReviewAddress(
		'<script src="page.js">' +
			script +
			"</script>\n" +
			'<script type="\u00a0module\u00a0">' +
			script +
			"</script>",
	);
	assert.equal(result.code, 1);
	assert.equal(result.lines.length, 2);
	assert.match(result.lines[0], inlineFinding);
	assert.match(result.last, inlineCount);
});

it("published review addresses applies its script type and src policy", () => {
	for (const { attributes, publicationReads } of listScriptAttributes()) {
		const result = readInlineReviewAddress(
			`\n<script${attributes}>${script}</script>`,
		);
		assert.equal(result.code, Number(publicationReads), attributes);
		assert.match(
			result.last,
			publicationReads
				? inlineCount
				: new RegExp(TRAILING_0_FINDINGS_IN_CLOUDBALLOON_PATTERN),
			attributes,
		);
		if (publicationReads)
			assert.match(result.lines[0], inlineFinding, attributes);
	}
});

const inspectPublication = (
	files,
	product,
	{ aggregate = false, emptyFolders = [], pageReadFailure } = {},
) => {
	const context = buildCheckValues(files, product, {
		includeSourceCounts: true,
		emptyFolders,
	});
	const report = runReviewAddresses(context, {
		hasBuiltFile: (path) => {
			if (pageReadFailure) throw pageReadFailure;
			return context.sources.exists(path);
		},
	});
	const receipt = aggregate
		? collectSingleCheck("review-addresses", report)
		: report;
	return {
		status: receipt.code,
		stdout: `${receipt.lines.join("\n")}\n`,
		stderr: "",
	};
};

const buildPublication = (product = "cloudsunset", param = "heron") => {
	const page = `${product}/index.html`;
	const registry = `src/${product}/page-registry.json`;
	const files = {
		[registry]: {
			pages: { [page]: { params: { [param]: "Review fixture" } } },
			states: [
				{ writePage: page, state: `?${param}` },
				...(product === "cloudsunset"
					? [{ page, state: "?day=2026-03", dateDial: "Earlier month" }]
					: []),
			],
		},
	};
	const context = buildCheckValues(files, product);
	const emptyFolders = [];
	let pageReadFailure;
	return {
		output: join(context.root, "dist", page),
		writePage: (body) => {
			files[`dist/${page}`] = `<!doctype html><title>Home</title>${body}`;
		},
		writeScript: (body) => {
			files[`dist/${product}/app.js`] = body;
		},
		writeRegistry: (body) => {
			files[registry] = body;
		},
		emptyProduct: () => emptyFolders.push(`dist/${product}`),
		setPageReadFailure: (failure) => {
			pageReadFailure = failure;
		},
		run: ({ aggregate } = {}) =>
			inspectPublication(files, product, {
				aggregate,
				emptyFolders,
				pageReadFailure,
			}),
	};
};

const PUBLIC_DATE = "new URL(location.href).searchParams.get('day');";

const REVIEW_READER = 'new URLSearchParams(location.search).has("heron");';

const checkFindingCount = (result, count, diagnostic) => {
	assert.equal(result.status, Number(count > 0), result.stdout + result.stderr);
	assert.match(result.stdout, new RegExp(`\\b${count} finding`));
	if (diagnostic) assert.match(result.stdout, diagnostic);
};

it("checks a button's form destination against the resolved page base", () => {
	const ready = buildPublication();
	ready.writePage(
		'<link rel="canonical" href="https://first.example/cloudsunset/index.html">' +
			'<base href="https://second.example/cloudsunset/">' +
			'<button formaction="index.html?heron=pecks">Review</button>' +
			'<button formaction="https://first.example/cloudsunset/index.html?heron=pecks">External</button>' +
			'<button formaction="index.html?day=2027-01">Public date</button>',
	);
	const result = ready.run();
	checkFindingCount(
		result,
		1,
		new RegExp(INDEX_HTML_1_REVIEW_LINK_USES_HERON_PATTERN),
	);
});

describe("review-addresses", () => {
	it("counts the published page and script separately with a lawful date reader", () => {
		const build = buildPublication();
		build.writePage('<script src="app.js"></script>');
		build.writeScript(PUBLIC_DATE);
		const result = build.run();

		assert.equal(result.status, 0, result.stderr + result.stdout);
		assert.equal(
			result.stdout,
			"review-addresses: 1 published pages read, 1 scripts read, 0 findings in cloudsunset, 1 source files\n",
		);
	});

	it("reports a script that could not be inspected", () => {
		const build = buildPublication();
		build.writePage("<script>const expression = ;</script>");

		checkFindingCount(
			build.run(),
			1,
			new RegExp(INDEX_HTML_UNEXPECTED_TOKEN_PATTERN),
		);
	});

	it("reports a review query read in an inline event handler", () => {
		const build = buildPublication();
		build.writePage(`<button onclick='${REVIEW_READER}'>Look</button>`);

		checkFindingCount(
			build.run(),
			1,
			new RegExp(INDEX_HTML_READS_REVIEW_QUERY_PATTERN),
		);
	});

	it("rejects relative review links in each public scope through the aggregate", () => {
		for (const [product, param] of [
			["cloudsoup", "search"],
			["cloudballoon", "state"],
			["cloudforest", "state"],
			["cloudsunset", "heron"],
		]) {
			const build = buildPublication(product, param);
			build.writePage(
				`<a href="index.html?${param}${param === "heron" ? "=pecks" : ""}">Review</a>`,
			);
			checkFindingCount(
				build.run({ aggregate: true }),
				1,
				new RegExp(INDEX_HTML_REVIEW_LINK_USES_PATTERN),
			);
		}
	});

	it("rejects a same-site absolute file link and admits an external query and the public date", () => {
		const build = buildPublication();

		build.writePage(
			`<a href="${pathToFileURL(build.output)}?heron=pecks">Review</a>`,
		);
		checkFindingCount(
			build.run(),
			1,
			new RegExp(INDEX_HTML_REVIEW_LINK_USES_HERON_PATTERN),
		);
		build.writePage(
			'<a href="https://example.org/cloudsunset/index.html?heron=pecks">External</a><a href="?day=2027-01">Date</a>',
		);
		build.writeScript(PUBLIC_DATE);
		checkFindingCount(build.run(), 0);
	});

	it("checks same-origin HTTP and network-path links when the page declares its origin", () => {
		const build = buildPublication();

		build.writePage(
			'<link rel="canonical" href="https://beans.example/cloudsunset/index.html">' +
				'<a href="//beans.example/cloudsunset/index.html?heron=pecks">Review</a>',
		);
		checkFindingCount(
			build.run(),
			1,
			new RegExp(INDEX_HTML_REVIEW_LINK_USES_HERON_PATTERN),
		);
	});
});

describe("review-addresses: query readers and published products", () => {
	it("rejects a live inline query reader and ignores an inert data script", () => {
		const build = buildPublication();

		build.writePage(`<script>${REVIEW_READER}</script>`);
		checkFindingCount(
			build.run(),
			1,
			new RegExp(INDEX_HTML_READS_REVIEW_QUERY_PATTERN),
		);
		build.writePage(
			'<script type="application/json">{"text":"location.search"}</script>',
		);
		checkFindingCount(build.run(), 0);
	});

	it("rejects a linked query reader and ignores matching comments and strings", () => {
		const build = buildPublication();

		build.writePage('<script src="app.js"></script>');
		build.writeScript(REVIEW_READER);
		checkFindingCount(
			build.run(),
			1,
			new RegExp(APP_JS_READS_REVIEW_QUERY_PATTERN),
		);
		build.writeScript(
			'// location.search\n/* new URLSearchParams(location.search) */\nconst example = "location.search";\n' +
				PUBLIC_DATE,
		);
		checkFindingCount(build.run(), 0);
	});

	it("refuses a review key in the minified public date reader", () => {
		const build = buildPublication();

		build.writePage('<script src="app.js"></script>');

		const text =
			"const e=settings.params;new URLSearchParams(location.search).get(e.day);";
		build.writeScript(text);
		checkFindingCount(build.run(), 0);

		const planted = text.replace(PUBLIC_DATE_READER_PATTERN, "$1heron)");

		assert.notEqual(planted, text, "the public date read must be present");
		build.writeScript(planted);
		checkFindingCount(
			build.run(),
			1,
			new RegExp(APP_JS_READS_REVIEW_QUERY_PATTERN),
		);
	});

	it("refuses an absent or empty product even when another product has pages", () => {
		const build = buildPublication("cloudforest", "state");

		checkFindingCount(
			build.run(),
			1,
			new RegExp(MISSING_PUBLISHED_PRODUCT_PATTERN),
		);
		build.emptyProduct();
		checkFindingCount(
			build.run(),
			1,
			new RegExp(MISSING_PUBLISHED_PAGE_PATTERN),
		);
		build.writePage("<p>Home</p>");
		checkFindingCount(build.run(), 0);
	});
});

it("preserves the date read through an assigned parameter map and the unchanged address", () => {
	const publication = buildPublication();
	publication.writePage(
		'<script src="app.js"></script><a href="/cloudsunset/index.html?day=2027-01">Date</a>',
	);
	publication.writeScript(
		[
			"let keys; keys = settings.params;",
			"new URL(location.href).searchParams.get(keys.day);",
			"history.replaceState(null, '', location.pathname + window.location.search);",
		].join("\n"),
	);

	checkFindingCount(publication.run(), 0);
});

for (const [label, source] of [
	[
		"a search parameter method on a URL",
		"new URL(location.href).searchParams.has('heron');",
	],
	["a location property through window", "window.location.search;"],
	[
		"a date read through a different URL constructor",
		"new Other(location.href).searchParams.get('day');",
	],
	[
		"a date read through a URL with a base",
		"new URL(location.href, origin).searchParams.get('day');",
	],
	[
		"a date lookup through a non-parameter map",
		"const keys = settings.other; new URL(location.href).searchParams.get(keys.day);",
	],
	[
		"a date read from a different location property",
		"new URL(location.pathname).searchParams.get('day');",
	],
	[
		"a date lookup through a compound assignment",
		"let keys; keys += settings.params; new URL(location.href).searchParams.get(keys.day);",
	],
	[
		"a date lookup that tests for presence",
		"new URL(location.href).searchParams.has('day');",
	],
	[
		"a history replacement with state",
		"history.replaceState({}, '', location.pathname + location.search);",
	],
	[
		"a history replacement with an extra argument",
		"history.replaceState(null, '', location.pathname + location.search, extra);",
	],
	[
		"a history replacement with a title",
		"history.replaceState(null, 'Title', location.pathname + location.search);",
	],
]) {
	it(`reports ${label}`, () => {
		const publication = buildPublication();
		publication.writePage(`<script>${source}</script>`);

		checkFindingCount(
			publication.run(),
			1,
			new RegExp(INDEX_HTML_READS_REVIEW_QUERY_PATTERN),
		);
	});
}

it("resolves root-relative destinations in a file build and ignores paths outside it", () => {
	const publication = buildPublication();
	publication.writePage(
		'<a href="/cloudsunset/index.html?heron=pecks">Review</a>' +
			'<a href="../../outside.html?heron=pecks">Outside</a>',
	);

	checkFindingCount(
		publication.run(),
		1,
		new RegExp(INDEX_HTML_REVIEW_LINK_USES_HERON_PATTERN),
	);
});

it("reports a review key after resolving dot segments at the site root", () => {
	const publication = buildPublication();
	publication.writePage(
		'<a href="/../cloudsunset/index.html?heron=pecks">Review</a>',
	);

	checkFindingCount(
		publication.run(),
		1,
		new RegExp(INDEX_HTML_REVIEW_LINK_USES_HERON_PATTERN),
	);
});

it("uses the canonical link to distinguish an external URL from a local form action", () => {
	const publication = buildPublication();
	publication.writePage(
		[
			'<link rel="alternate" href="https://different.example/cloudsunset/index.html">',
			'<link rel="canonical" href="https://beans.example/cloudsunset/index.html">',
			'<a href="https://different.example/cloudsunset/index.html?heron=pecks">Other site</a>',
			'<form action="/cloudsunset/index.html?heron=pecks"></form>',
		].join("\n"),
	);

	checkFindingCount(
		publication.run(),
		1,
		new RegExp(INDEX_HTML_4_REVIEW_LINK_USES_HERON_PATTERN),
	);
});

it("reports an unreadable page registry and a published page whose address cannot be followed", () => {
	const first = buildPublication();
	first.writePage("<p>Public page</p>");
	first.writeRegistry("{");

	checkFindingCount(first.run(), 1, new RegExp(JSON_PROPERTY_NAME_PATTERN));

	const second = buildPublication();
	second.emptyProduct();
	second.setPageReadFailure(new Error("ELOOP: too many symbolic links"));

	checkFindingCount(second.run(), 1, new RegExp(ELOOP_PATTERN));
});

it("judges a sibling product query consistently in full and focused publication checks", () => {
	const products = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
	const files = Object.fromEntries(
		products.flatMap((product) => {
			const page = `${product}/index.html`;

			return [
				[
					`src/${product}/page-registry.json`,
					{
						pages: {
							[page]: {
								params: product === "cloudsoup" ? { search: "Review" } : {},
							},
						},
						states: [],
					},
				],
				[
					`dist/${page}`,
					product === "cloudballoon"
						? '<a href="../cloudsoup/index.html?search=x">Review</a>'
						: "<p>Home</p>",
				],
			];
		}),
	);
	files["dist/shared/page.js"] = "const shared = true;";

	for (const args of [[], ["cloudballoon"]]) {
		const result = inspectPublication(files, args[0]);
		checkFindingCount(
			result,
			1,
			new RegExp(BALLOON_REVIEW_LINK_FINDING_PATTERN),
		);
		assert.match(result.stdout, EXPECTED_1_SCRIPTS_READ_FINDING_PATTERN);
	}
});

it("reports prepared tables and their controls in ordinary scripts", () => {
	for (const marker of [
		"No prepared table",
		"showReviewScreen",
		"review-last-card",
		"shuffle-time",
		"MissingPreparedTable",
		"releaseReview",
	]) {
		const publication = buildPublication();
		publication.writePage('<script src="app.js"></script>');
		publication.writeScript(`const lookup=${JSON.stringify(marker)};`);
		const report = publication.run();
		assert.equal(report.status, 1, marker);
		assert.ok(report.stdout.includes("app.js"), report.stdout);
	}
});
