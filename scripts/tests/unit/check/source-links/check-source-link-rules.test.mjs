import { buildWebSearchLink } from "../../../../../src/shared/sources/web-search.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	readAnchors,
	findLinkFaults,
} from "../../../../check/source-links/check-source-link-rules.mjs";
import { SOURCE_LINK_EVIDENCE } from "../../../../check/source-links/source-link-evidence.mjs";
import { renderWebSearch } from "../../../../../src/shared/sources/render-web-search.mjs";
import { readSourcePainterWord } from "../../../../shared/testing/fixtures/source-painter-values.mjs";
import { buildSourceModuleReader } from "../../../../shared/testing/fixtures/source-module-values.mjs";
import {
	PAGE,
	SCRIPT,
	aws,
	away,
	safe,
	approved,
	buildMarkedLink,
	sourceLinkPolicy,
	sourceLinkReport,
	checkNoScriptFindings,
} from "../../../../shared/testing/fixtures/source-link-values.mjs";

const CLASS_SOURCE_ADDRESS_PATTERN = /(class="source-address"[^>]*>[^<]*)/;

const REL_PATTERN = / rel="[^"]*"/;

const HREF_PATTERN = /href="[^"]+"/;

const TRAILING_0_FINDINGS_PATTERN = /0 findings$/;

const PATH_SVG_PATTERN = /<path.*?<[/]svg>/;

const SVG_BOUNDARY_PATTERN = /<svg\b.*?<\/svg>/;

const faults = [
	[
		"a family class outside the bar",
		`<a class="fam-item" href="${away}">Cloud Soup</a>`,
		"leaves its product without a new tab",
	],
	[
		"a protocol-relative outside link in the same tab",
		'<a href="//example.org/guide">Guide</a>',
		"leaves its product without a new tab",
	],
	[
		"an absolute link in the same tab",
		'<a href="https://example.org/guide">Guide</a>',
		"leaves its product without a new tab",
	],
	[
		"a raw address among nested link text",
		`<a href="${aws}" ${safe}><span>${aws}</span></a>`,
		"shows a raw address",
	],
	[
		"an address displayed without its scheme",
		`<a href="${aws}" ${safe}>docs.aws.amazon.com/storage/</a>`,
		"shows a raw address",
	],
	[
		"an AWS link outside the family component",
		`<a href="${aws}" ${safe}>Storage guide</a>`,
		"AWS link must use the family source component",
	],
];

const external = "https://example.org/guide";

const sameTab = "leaves its product without a new tab";

it("keeps sibling product home links in the family bar in the same tab", async () => {
	const buildLinkMarkup = (href, attributes = "") =>
		`<nav class="fam"><ul><li><a class="fam-item" href="${href}" ${attributes}>Cloud Soup</a></li></ul></nav>`;
	const good = await sourceLinkReport({
		[PAGE]: buildLinkMarkup("../cloudsoup/index.html"),
	});

	assert.equal(good.code, 0, good.lines.join("\n"));

	const newTab = await sourceLinkReport({
		[PAGE]: buildLinkMarkup("../cloudsoup/index.html", safe),
	});

	assert.equal(newTab.code, 1, newTab.lines.join("\n"));
	assert.ok(
		newTab.lines.some((line) =>
			line.includes("family bar product link must stay in the same tab"),
		),
	);

	const deepLink = await sourceLinkReport({ [PAGE]: buildLinkMarkup(away) });

	assert.equal(deepLink.code, 1, deepLink.lines.join("\n"));
	assert.ok(
		deepLink.lines.some((line) =>
			line.includes("leaves its product without a new tab"),
		),
	);
});

for (const [name, anchor, message] of faults) {
	it(`finds ${name} in built markup and script-written markup with their lines`, async () => {
		const built = await sourceLinkReport({
			[PAGE]: `<main>\n${anchor}</main>`,
		});
		const script = await sourceLinkReport({
			[PAGE]: approved,
			[SCRIPT]: `void 0;\nnode.innerHTML = \`${anchor}\`;\n`,
		});

		for (const [result, file] of [
			[built, PAGE],
			[script, SCRIPT],
		]) {
			assert.equal(result.code, 1, result.stderr);
			assert.ok(
				result.lines.some(
					(line) => line.includes(`${file}:2:`) && line.includes(message),
				),
				result.lines.join("\n"),
			);
		}
	});
}

const readSourceList = async () => {
	const readModule = buildSourceModuleReader();
	const module = await readModule(
		"/check-values",
		SOURCE_LINK_EVIDENCE.referencePresentation,
	);
	module.readPageInputs();
	return module.reference.renderSourceList;
};

it("accepts a numbered source row with the family glyph and rejects a broken row", async () => {
	const sourceList = await readSourceList();
	const markup = sourceList([aws], "example");
	const [anchor] = readAnchors(parseHtml(markup));
	const input = {
		site: "cloudsoup",
		page: "cloudsoup/index.html",
		path: "index.html",
		kind: "page",
	};

	assert.deepEqual(findLinkFaults({ ...input, anchor }, sourceLinkPolicy), []);

	const invalidRows = [
		markup.replace(' data-address-path="full"', ""),
		markup.replace(">storage/", ">wrong/"),
		markup.replace("<ol role=", "<ul role=").replace("</ol>", "</ul>"),
		markup.replace(' rel="noopener noreferrer"', ""),
		markup.replace(PATH_SVG_PATTERN, "</svg>"),
	];

	for (const invalid of invalidRows) {
		assert.notEqual(invalid, markup);
		const [invalidAnchor] = readAnchors(parseHtml(invalid));
		assert.ok(
			findLinkFaults(
				{ ...input, anchor: invalidAnchor },
				sourceLinkPolicy,
			).some((fault) => fault.rule === "aws-component"),
		);
	}
	assert.ok(
		findLinkFaults(
			{ ...input, site: "cloudballoon", anchor },
			sourceLinkPolicy,
		).some((fault) => fault.rule === "aws-component"),
	);
});

it("rejects a genuine numbered-source glyph moved into the address text", async () => {
	const sourceList = await readSourceList();
	const markup = sourceList(
		["https://docs.aws.amazon.com/example/latest/guide/guide.html"],
		"example",
	);
	const glyph = markup.match(SVG_BOUNDARY_PATTERN)?.[0];

	assert.ok(glyph);

	const moved = markup
		.replace(glyph, "")
		.replace(CLASS_SOURCE_ADDRESS_PATTERN, `$1${glyph}`);
	const [anchor] = readAnchors(parseHtml(moved));
	const input = {
		site: "cloudsoup",
		page: "cloudsoup/index.html",
		path: "index.html",
		kind: "page",
	};

	assert.deepEqual(
		findLinkFaults({ ...input, anchor }, sourceLinkPolicy).map(
			(fault) => fault.rule,
		),
		["aws-component"],
	);
});

it("treats Search the web as an outside link and still refuses an AWS anchor carrying its role", () => {
	const subject = {
		type: "section",
		kind: "access",
		service: "Amazon EFS",
		subHeading: "Access",
	};
	const link = renderWebSearch({
		link: buildWebSearchLink(subject, subject, readSourcePainterWord),
		escape: formatHtmlText,
	});
	const input = {
		site: "cloudsoup",
		page: "cloudsoup/index.html",
		path: "index.html",
		kind: "page",
	};
	const readFaults = (html) =>
		findLinkFaults(
			{ ...input, anchor: readAnchors(parseHtml(html))[0] },
			sourceLinkPolicy,
		).map((fault) => fault.rule);

	assert.deepEqual(readFaults(link), []);
	assert.deepEqual(readFaults(link.replace(REL_PATTERN, "")), [
		"unsafe-relation",
	]);
	assert.deepEqual(readFaults(link.replace(HREF_PATTERN, `href="${aws}"`)), [
		"aws-component",
	]);
});

it("allows an outside anchor made safe by uppercase HTML attribute names", async () => {
	await checkNoScriptFindings([
		'const link = document.createElement("a");',
		`link.href = "${external}";`,
		'link.textContent = "Guide";',
		'link.setAttribute("TARGET", "_blank");',
		'link.setAttribute("REL", "noopener");',
	]);
});

it("finds an outside anchor in uppercase markup in an inline script", async () => {
	const result = await sourceLinkReport({
		[PAGE]:
			approved +
			"\n<SCRIPT>node.innerHTML = '<A HREF=\"" +
			external +
			"\">Guide</A>';</SCRIPT>",
	});

	assert.deepEqual(result.lines.slice(0, -1), [
		`source-links: ${PAGE}:2: ${sameTab}: ${external}`,
	]);
	assert.equal(result.code, 1, result.stderr);
});

it("accepts source links, in-product pages, hashes and comment lookalikes", async () => {
	const result = await sourceLinkReport({
		[PAGE]:
			approved +
			buildMarkedLink("https://aws.amazon.com/product/", "Product guide") +
			'<a href="index.html">Cloud Balloon</a><a href="#answer">Answer</a><!-- <a href="https://example.org/">x</a> -->',
		[SCRIPT]:
			'// node.innerHTML = `<a href="https://example.org/">outside</a>`;\n' +
			'node.innerHTML = \'<a href="../cloudsoup/index.html" target="_blank" rel="noopener">Cloud Soup</a>\';',
	});

	assert.equal(result.code, 0, result.lines.join("\n") || result.stderr);
	assert.match(result.last, TRAILING_0_FINDINGS_PATTERN);
});

it("rejects a false component marker and keeps an exception in its own output kind", async () => {
	const fake = `<a class="source-link" href="${aws}" ${safe}>Storage guide</a>`;
	const allowedRows = [[PAGE, "page", "aws-component", PAGE, 1, aws]];
	const result = await sourceLinkReport(
		{ [PAGE]: fake, [SCRIPT]: `node.innerHTML = \`${fake}\`;` },
		allowedRows,
	);

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${SCRIPT}:1: AWS link must use`),
		),
	);
	assert.ok(result.lines.every((line) => !line.includes(`${PAGE}:1:`)));
});

for (const [name, anchor, diagnostic] of [
	[
		"an unrelated glyph",
		approved.replace(/<path.*?<\/svg>/, '<circle cx="2" cy="2" r="1"/></svg>'),
		"AWS link must use",
	],
	[
		"a name without the new-tab notice",
		approved.replace(/aria-label="[^"]+"/, 'aria-label="Storage guide"'),
		"AWS link must use",
	],
	[
		"an icon with no sibling-product name",
		'<a href="../cloudsoup/index.html" target="_blank" rel="noopener"><svg></svg></a>',
		"needs a destination name",
	],
	[
		"a family chip missing the safe relation",
		buildMarkedLink(away, "Storage").replace(' rel="noopener noreferrer"', ""),
		"needs the family source component",
	],
]) {
	it(`rejects ${name} in pages and script markup`, async () => {
		for (const [file, files] of [
			[PAGE, { [PAGE]: anchor }],
			[
				SCRIPT,
				{ [PAGE]: approved, [SCRIPT]: `node.innerHTML = \`${anchor}\`;` },
			],
		]) {
			const result = await sourceLinkReport(files);
			assert.equal(result.code, 1, result.last);
			assert.ok(
				result.lines.some(
					(line) => line.includes(`${file}:1:`) && line.includes(diagnostic),
				),
				result.lines.join("\n"),
			);
		}
	});
}

it("resolves a nested script link against the document that writes it", async () => {
	const script = "dist/cloudballoon/parts/paint.js";
	const result = await sourceLinkReport({
		[PAGE]: `${approved}<script src="parts/paint.js"></script>`,
		[script]: 'node.innerHTML = `<a href="../cloudsoup/index.html">Soup</a>`;',
	});

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${script}:1: leaves its product`),
		),
	);
});

it("refuses an unresolved destination in a hand-written _blank anchor", async () => {
	const result = await sourceLinkReport({
		[PAGE]: approved,
		[SCRIPT]: `node.innerHTML = \`<a href="\${guide.address}" target="_blank">Guide</a>\`;`,
	});

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some(
			(line) => line.includes(`${SCRIPT}:1:`) && line.includes("unresolved"),
		),
	);
});

it("resolves literal link-attribute constants in script markup", async () => {
	const script =
		'const target = \' target="_blank" rel="noopener"\';\n' +
		"detail.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\"' + target + '>Soup</a>';";
	const result = await sourceLinkReport({ [PAGE]: approved, [SCRIPT]: script });

	assert.equal(result.code, 0, result.lines.join("\n") || result.stderr);
});
