// Exercises the metadata rule on built trees and on markup that resembles a tag.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const SOUP_CARDS = "data/cloudsoup/cards/storage.json";
const SUNSET_ENTRIES = "data/cloudsunset/register/entries.json";
const HOME = "dist/cloudsoup/index.html";

function fixture(html, files = {}) {
	return makeTree({
		[SOUP_CARDS]: [
			{
				name: { text: "Amazon Simple Storage Service" },
				shortName: { text: "Amazon S3" },
			},
			{ name: { text: "CloudFormation" }, shortName: null },
		],
		[SUNSET_ENTRIES]: [{ record: { name: "Amazon WorkDocs" } }],
		[HOME]: html,
		...files,
	});
}

describe("built metadata", () => {
	after(removeTrees);

	it("N154 refuses a service name in the assembled social metadata and keeps the product heading in view", () => {
		const html = '<meta charset="utf-8"><h1>CloudFormation</h1>';
		const run = (title) =>
			runCheck(
				"metadata",
				fixture(html, {
					"dist/index.html": `<meta property="og:title" content="${title}">`,
				}),
			);
		const planted = run("CloudFormation");
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"metadata: dist/index.html:1: <meta> content contains CloudFormation",
			"metadata: 2 built pages read, 2 meta tags read, 1 finding",
		]);
		const lawful = run("Cloud Soup guide");
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"metadata: 2 built pages read, 2 meta tags read, 0 findings",
		);
	});

	const forbidden = [
		["description", '<meta name="description" content="Learn AWS.">', "AWS"],
		[
			"Open Graph",
			"<META property='og:description' content='An Amazon reference'>",
			"Amazon",
		],
		[
			"Twitter",
			"<meta name=twitter:title content=CloudFormation>",
			"CloudFormation",
		],
		["keywords", '<meta name="keywords" content="cloud, S&#51;">', "S3"],
		[
			"application name",
			'<meta name="application-name"\n content="workdocs">',
			"WorkDocs",
		],
		[
			"attribute names in metadata",
			'<meta name="Amazon" content="Reference">',
			"Amazon",
		],
	];
	for (const [kind, markup, name] of forbidden) {
		it("refuses " + kind + " metadata containing a mark", () => {
			const result = runCheck(
				"metadata",
				fixture("<head>\n" + markup + "\n</head>"),
			);
			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some(
					(line) =>
						line.includes(HOME + ":2:") &&
						line.toLowerCase().includes(name.toLowerCase()),
				),
			);
			assert.match(
				result.last,
				/1 built pages read, 1 meta tags read, 1 finding$/,
			);
		});
	}

	it("passes an original description and keeps visible titles and text outside the scan", () => {
		const result = runCheck(
			"metadata",
			fixture(`<head>
<title>Amazon S3 · Cloud Soup</title>
<meta name="description" content="A reference to browse.">
<!-- <meta name="keywords" content="AWS"> -->
<script>const sample = '<meta name="description" content="Amazon">';</script>
</head><body><h1>CloudFormation at AWS</h1></body>`),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(
			result.last,
			/1 built pages read, 1 meta tags read, 0 findings$/,
		);
	});

	it("reads the assembled redirect and the separately built Sunset register", () => {
		const mark = '<meta name="description" content="Amazon">';
		const result = runCheck(
			"metadata",
			fixture('<meta charset="utf-8">', {
				"dist/cloudsunset/index.html": mark,
				"dist/index.html": mark,
			}),
		);
		assert.equal(result.code, 1);
		assert.match(
			result.last,
			/3 built pages read, 3 meta tags read, 2 findings$/,
		);
	});

	it("fails when a selected app has no built page", () => {
		const result = runCheck(
			"metadata",
			fixture('<meta charset="utf-8">', {
				"src/cloudsunset/pages/config.mjs": {},
			}),
			["cloudsunset"],
		);
		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), /no built page/);
	});

	it("reports a missing build in the default scope when the product has a build registration", () => {
		const html = '<meta charset="utf-8">';
		const registration = { "src/cloudsunset/pages/config.mjs": {} };
		const result = runCheck("metadata", fixture(html, registration));
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"metadata: cloudsunset: no built page",
			"metadata: 1 built pages read, 1 meta tags read, 1 finding",
		]);
		const lawful = runCheck(
			"metadata",
			fixture(html, { ...registration, "dist/cloudsunset/index.html": html }),
		);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"metadata: 2 built pages read, 2 meta tags read, 0 findings",
		);
	});

	it("fails when the service catalogue is missing", () => {
		const result = runCheck(
			"metadata",
			makeTree({ [HOME]: '<meta charset="utf-8">' }),
		);
		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), /no service names/);
	});
});
