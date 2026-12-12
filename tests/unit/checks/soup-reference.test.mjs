// Plant markup failures that apply to every page of the Cloud Soup reference.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parse } from "../../../scripts/check/html.mjs";
import { judge } from "../../../scripts/check/laws/judge.mjs";

function findingsOf(body) {
	const page = {
		path: "cloudsoup/storage/example/index.html",
		tree: parse(`<html data-product="cloudsoup">${body}</html>`),
	};
	return judge({ pages: [page] }).findings;
}

describe("Cloud Soup page rules", () => {
	it("M1 refuses a second menu level and accepts a direct service row", () => {
		const nav = (markup) =>
			`<div id="side"><nav><ul class="areas"><li class="aa">${markup}</li></ul></nav></div>`;
		const rows =
			'<ul class="side-rows"><li><a class="go" href="s3.html"><span class="well"></span><span data-field="service.name">S3</span></a></li></ul>';
		const direct = '<a class="go-aa" href="../">Storage</a>' + rows;
		assert.deepEqual(findingsOf(nav(direct)), []);
		assert.match(
			findingsOf(
				nav(direct.replace(rows, `<ul><li>Block${rows}</li></ul>`)),
			)[0],
			/direct service rows/,
		);
	});

	it("FR.13 requires the family Mark at the title with an accessible AWS page label", () => {
		const href = "https://docs.aws.amazon.com/guide.html";
		const named = `<a class="section-source" data-label-aria="source.awsPage" href="${href}"></a>`;
		const square = `<a class="section-source" href="${href}"></a>`;
		const title = (link) =>
			`<article class="soup-svc"><div class="title-row"><span class="title-source">${link}</span></div></article>`;
		const cost = (link) =>
			`<article class="soup-svc"><section data-kind="cost"><div class="kind-head">${link}</div></section></article>`;
		assert.deepEqual(findingsOf(title(named)), []);
		assert.deepEqual(findingsOf(cost(square)), []);
		assert.match(findingsOf(title(square))[0], /AWS page/);
		assert.match(findingsOf(cost(named))[0], /Cost/);
		assert.match(
			findingsOf(
				`<article class="soup-svc"><section class="sec">${square}</section></article>`,
			)[0],
			/Cost/,
		);
	});

	it("L6 and T1 refuse a link in a comparison row heading and an unnamed table style", () => {
		const table = (name, kind = "cmp") =>
			`<table class="${kind}"><tr><th scope="row">${name}</th></tr></table>`;
		assert.deepEqual(findingsOf(table("Amazon EFS")), []);
		assert.match(
			findingsOf(table('<a href="efs.html">Amazon EFS</a>'))[0],
			/row heading must be text/,
		);
		assert.match(
			findingsOf(table("Amazon EFS", "other"))[0],
			/comparison table component/,
		);
	});
});
