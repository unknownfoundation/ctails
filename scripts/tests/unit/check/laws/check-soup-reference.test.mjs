// Plant markup failures that apply to every page of the Cloud Soup reference.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import { checkSoupReference } from "../../../../check/laws/check-soup-reference.mjs";

const PAGE = "cloudsoup/storage/example/index.html";

const CARD_SOURCE =
	"a card source must be a row in its source list; no heading carries a source mark";

const findingsAtPage = (...diagnostics) =>
	diagnostics.map((diagnostic) => `${PAGE}:1: ${diagnostic}`);

const readFindings = (body, product = "cloudsoup") => {
	const page = {
		path: PAGE,
		tree: parseHtml(`<html data-product="${product}">${body}</html>`),
	};

	const findings = [];
	checkSoupReference(page, findings, ["cloudsoup"]);
	return findings;
};

describe("Cloud Soup page rules", () => {
	it("refuses a second menu level and accepts a direct service row", () => {
		const buildSideColumnMarkup = (markup) =>
			`<div id="side"><nav><ul class="areas"><li class="side-area">${markup}</li></ul></nav></div>`;
		const rows =
			'<ul class="side-rows"><li><a class="go" href="s3.html"><span class="well"></span><span data-field="service.name">S3</span></a></li></ul>';
		const direct = `<a class="go-side-area" href="../">Storage</a>${rows}`;

		assert.deepEqual(readFindings(buildSideColumnMarkup(direct)), []);
		assert.deepEqual(
			readFindings(
				buildSideColumnMarkup(
					direct.replace(rows, `<ul><li>Block${rows}</li></ul>`),
				),
			),
			findingsAtPage("the area menu must contain direct service rows"),
		);
	});

	it("a heading mark is a finding", () => {
		const href = "https://docs.aws.amazon.com/guide.html";
		const named = `<a class="section-source" data-label-aria="source.awsPage" href="${href}"></a>`;
		const square = `<a class="section-source" href="${href}"></a>`;
		const buildServiceHeadingMarkup = (link) =>
			`<article class="soup-service"><div class="title-row"><span class="title-source">${link}</span></div></article>`;
		const buildCostHeadingMarkup = (link) =>
			`<article class="soup-service"><section data-kind="cost"><div class="kind-head">${link}</div></section></article>`;

		assert.deepEqual(
			readFindings(buildServiceHeadingMarkup(named)),
			findingsAtPage(CARD_SOURCE),
		);
		assert.deepEqual(
			readFindings(buildCostHeadingMarkup(square)),
			findingsAtPage(CARD_SOURCE),
		);
		assert.deepEqual(
			readFindings(
				buildCostHeadingMarkup(
					`<span class="section-source-links">${square}</span>`,
				),
			),
			findingsAtPage(CARD_SOURCE),
		);
		assert.deepEqual(
			readFindings(buildServiceHeadingMarkup(square)),
			findingsAtPage(CARD_SOURCE),
		);
		assert.deepEqual(
			readFindings(buildCostHeadingMarkup(named)),
			findingsAtPage(CARD_SOURCE),
		);
		assert.deepEqual(
			readFindings(
				`<article class="soup-service"><section class="section">${square}</section></article>`,
			),
			findingsAtPage(CARD_SOURCE),
		);
	});

	it("allows an AWS source in the card source list and a link outside AWS", () => {
		const markup =
			'<article class="soup-service"><ol><li><a class="source-list-link" href="https://docs.aws.amazon.com/guide.html">Guide</a></li></ol><a href="https://example.test/guide.html">Guide</a></article>';
		assert.deepEqual(readFindings(markup), []);
	});

	it("refuses a link in a comparison row heading and an unnamed table style", () => {
		const buildComparisonTable = (name, kind = "comparison") =>
			`<table class="${kind}"><tr><th scope="row">${name}</th></tr></table>`;

		assert.deepEqual(readFindings(buildComparisonTable("Amazon EFS")), []);
		const link = '<a href="efs.html">Amazon EFS</a>';
		for (const markup of [link, `<span class="type-name">${link}</span>`])
			assert.deepEqual(
				readFindings(buildComparisonTable(markup)),
				findingsAtPage("a comparison row heading must be text"),
			);
		const unstyled = buildComparisonTable("Amazon EFS", "other");
		assert.deepEqual(
			readFindings(unstyled),
			findingsAtPage("use the comparison table component"),
		);
		assert.deepEqual(readFindings(unstyled, "cloudsunset"), []);
	});
});
