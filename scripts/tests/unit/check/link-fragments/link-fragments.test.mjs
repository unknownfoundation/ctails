import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { runLinkFragments } from "../../../../check/link-fragments/link-fragments.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const SOUP_CLEAN_LINK_SUMMARY_PATTERN =
	/1 built pages read, 3 links read, 0 findings in cloudsoup$/;
const TWO_LINKS_ONE_FINDING_PATTERN =
	/1 built pages read, 2 links read, 1 finding$/;
const ONE_LINK_FINDING_PATTERN = /1 built pages read, 1 links read, 1 finding$/;

const inspectFragments = (files, { args = [] } = {}) => {
	const report = runLinkFragments(buildCheckValues(files, args[0]));
	return { ...report, last: report.lines.at(-1) };
};
const inspectAggregate = (files) =>
	collectSingleCheck("link-fragments", inspectFragments(files));

const SOUP = "dist/cloudsoup/index.html";
const SUNSET = "dist/cloudsunset/index.html";
const ASSEMBLED = "dist/index.html";

describe("fragments in links to AWS", () => {
	for (const [path, markup] of [
		[
			SOUP,
			'<a href="https://docs.aws.amazon.com/example.html#section">Guide</a>',
		],
		[
			SUNSET,
			"<a href='//AWS.amazon.com/example/?a=1&amp;b=2#'>Announcement</a>",
		],
		[ASSEMBLED, "<a HREF=https://repost.aws/example&#35;section>Article</a>"],
		[
			SOUP,
			'<a href="https://bucket.s3.amazonaws.com/example#section">File</a>',
		],
	]) {
		it(`refuses ${markup}`, () => {
			const result = inspectFragments({ [path]: markup });

			assert.equal(result.code, 1);
			assert.ok(result.lines.some((line) => line.includes(`${path}:1:`)));
			assert.match(result.last, ONE_LINK_FINDING_PATTERN);
		});
	}

	const query = "https://docs.aws.amazon.com/example.html?x=%23";
	const lawful = `<a href="${query}">Guide</a>\n`;

	it("reports a literal fragment beside an encoded hash in the query of the same page", () => {
		const result = inspectAggregate(
			{
				[SOUP]: `${lawful}<a href="${query}#section">Section</a>`,
			},
			{ args: ["--check=link-fragments"] },
		);

		assert.equal(result.code, 1);
		assert.deepEqual(
			result.lines.filter((line) => line.includes("AWS link has a fragment")),
			[`link-fragments: ${SOUP}:2: AWS link has a fragment: ${query}#section`],
		);
		assert.ok(
			result.lines.includes(
				"link-fragments: 1 built pages read, 2 links read, 1 finding",
			),
		);
		assert.equal(result.last, "all: 1 checks run, 1 failed");
	});

	it("accepts the encoded hash in both query strings", () => {
		const clean = inspectAggregate(
			{ [SOUP]: lawful + lawful },
			{ args: ["--check=link-fragments"] },
		);

		assert.equal(clean.code, 0);
		assert.ok(
			clean.lines.includes(
				"link-fragments: 1 built pages read, 2 links read, 0 findings",
			),
		);
		assert.equal(clean.last, "all: 1 checks run, 0 failed");
	});

	it("keeps local and other hosts’ anchors, query strings and encoded hash characters", () => {
		const markup = [
			'<a href="https://docs.aws.amazon.com/example.html?x=%23">Guide</a>',
			'<a href="../cloudsoup/index.html#storage">Card</a>',
			'<a href="https://aws.amazon.com.example.org/example#section">Another host</a>',
			'<!-- <a href="https://docs.aws.amazon.com/ignored#section">Guide</a> -->',
			"<script>const sample = '<a href=\"https://docs.aws.amazon.com/ignored#section\">Guide</a>';</script>",
		].join("\n");
		const result = inspectFragments(
			{ [SOUP]: markup },
			{ args: ["cloudsoup"] },
		);

		assert.equal(result.code, 0);
		assert.match(result.last, SOUP_CLEAN_LINK_SUMMARY_PATTERN);
	});
});

it("finds a fragment on an AWS address in an image map", () => {
	const address = "https://docs.aws.amazon.com/example.html";
	const report = inspectFragments({
		[SOUP]: `<map><area href="${address}"><area href="${address}#section"></map>`,
	});

	assert.equal(report.code, 1, report.lines.join("\n"));
	assert.deepEqual(
		report.lines.filter((line) => line.includes("AWS link has a fragment")),
		[`link-fragments: ${SOUP}:1: AWS link has a fragment: ${address}#section`],
	);
	assert.match(report.last, TWO_LINKS_ONE_FINDING_PATTERN);
});

const soup = "dist/cloudsoup/index.html";
const sunset = "dist/cloudsunset/index.html";
const family = "dist/index.html";
const aws = "https://docs.aws.amazon.com/example.html?x=%23";
const section = `<a href="${aws}#section">Section</a>`;

for (const [product, path, other] of [
	["cloudsoup", soup, sunset],
	["cloudsunset", sunset, soup],
]) {
	it(`the AWS fragment check reports only the selected ${product} link`, () => {
		const result = inspectFragments(
			{
				[path]: section,
				[other]: section,
				[family]: section,
			},
			{ args: [product] },
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`link-fragments: ${path}:1: AWS link has a fragment: ${aws}#section`,
			`link-fragments: 1 built pages read, 1 links read, 1 finding in ${product}`,
		]);
	});
}
