import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { runMetadata } from "../../../../check/metadata/metadata.mjs";

const NO_BUILT_PAGE_PATTERN = /no built page/;
const CLEAN_METADATA_SUMMARY_PATTERN =
	/1 built pages read, 1 meta tags read, 0 findings$/;
const METADATA_FINDINGS_SUMMARY_PATTERN =
	/3 built pages read, 3 meta tags read, 2 findings$/;
const NO_SERVICE_NAMES_PATTERN = /no service names/;
const METADATA_FINDING_SUMMARY_PATTERN =
	/1 built pages read, 1 meta tags read, 1 finding$/;

const inspectMetadata = (files, { args = [] } = {}) => {
	const report = runMetadata(buildCheckValues(files, args[0]));
	return { ...report, last: report.lines.at(-1) };
};

const SOUP_CARDS = "data/cloudsoup/cards/storage.json";
const SUNSET_ENTRIES = "data/cloudsunset/register/entries.json";
const BUILT_SOUP_PAGE = "dist/cloudsoup/index.html";

const buildFixture = (html, files = {}) => {
	return {
		[SOUP_CARDS]: [
			{
				name: { text: "Amazon Simple Storage Service" },
				shortName: { text: "Amazon S3" },
			},
			{ name: { text: "CloudFormation" }, shortName: null },
		],
		[SUNSET_ENTRIES]: [{ record: { name: "Amazon WorkDocs" } }],
		[BUILT_SOUP_PAGE]: html,
		...files,
	};
};

const bindBuildAvailabilityCases = () => {
	it("fails when a selected app has no built page", () => {
		const result = inspectMetadata(
			buildFixture('<meta charset="utf-8">', {
				"src/cloudsunset/build/config.mjs": {},
			}),
			{ args: ["cloudsunset"] },
		);

		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), NO_BUILT_PAGE_PATTERN);
	});

	it("reports a missing build in the default scope when the product has a build registration", () => {
		const html = '<meta charset="utf-8">';
		const registration = { "src/cloudsunset/build/config.mjs": {} };
		const result = inspectMetadata(buildFixture(html, registration));

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"metadata: cloudsunset: no built page",
			"metadata: 1 built pages read, 1 meta tags read, 1 finding",
		]);

		const lawful = inspectMetadata(
			buildFixture(html, {
				...registration,
				"dist/cloudsunset/index.html": html,
			}),
		);

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"metadata: 2 built pages read, 2 meta tags read, 0 findings",
		);
	});

	it("fails when the service catalogue is missing", () => {
		const result = inspectMetadata({
			[BUILT_SOUP_PAGE]: '<meta charset="utf-8">',
		});

		assert.equal(result.code, 1);
		assert.match(result.lines.join("\n"), NO_SERVICE_NAMES_PATTERN);
	});
};

describe("built metadata", () => {
	it("requires a complete name in metadata and reads previous service names", () => {
		const newNameField = "new_name";
		const names = ["Earlier Tables", "Archived Service", "Present Service"];
		const files = {
			[SOUP_CARDS]: [
				{
					name: { text: "Current Tables" },
					formerNames: [{ text: names[0] }],
				},
			],
			"data/cloudsunset/register/renames.json": [
				{
					record: { old_name: names[1], [newNameField]: names[2] },
				},
			],
		};
		const markup = (wording) =>
			`<meta name="description" content="${wording}">`;
		const lawful = inspectMetadata(
			buildFixture(
				markup("Amazonian laws describe Earlier Tablespoons"),
				files,
			),
		);
		assert.equal(lawful.code, 0);
		assert.deepEqual(lawful.lines, [
			"metadata: 1 built pages read, 1 meta tags read, 0 findings",
		]);

		const result = inspectMetadata(
			buildFixture(names.map(markup).join("\n"), files),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			"metadata: dist/cloudsoup/index.html:1: <meta> content contains Earlier Tables",
			"metadata: dist/cloudsoup/index.html:2: <meta> content contains Archived Service",
			"metadata: dist/cloudsoup/index.html:3: <meta> content contains Present Service",
			"metadata: 1 built pages read, 3 meta tags read, 3 findings",
		]);
	});

	it("refuses a service name in the assembled social metadata and keeps the product heading in view", () => {
		const html = '<meta charset="utf-8"><h1>CloudFormation</h1>';
		const run = (title) =>
			inspectMetadata(
				buildFixture(html, {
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

	const forbiddenValues = [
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

	for (const [kind, markup, name] of forbiddenValues) {
		it(`refuses ${kind} metadata containing a mark`, () => {
			const result = inspectMetadata(
				buildFixture(`<head>\n${markup}\n</head>`),
			);

			assert.equal(result.code, 1);
			assert.ok(
				result.lines.some(
					(line) =>
						line.includes(`${BUILT_SOUP_PAGE}:2:`) &&
						line.toLowerCase().includes(name.toLowerCase()),
				),
			);
			assert.match(result.last, METADATA_FINDING_SUMMARY_PATTERN);
		});
	}

	it("passes an original description and keeps visible titles and text outside the scan", () => {
		const result = inspectMetadata(
			buildFixture(`<head>
<title>Amazon S3 · Cloud Soup</title>
<meta name="description" content="A reference to browse.">
<!-- <meta name="keywords" content="AWS"> -->
<script>const sample = '<meta name="description" content="Amazon">';</script>
</head><body><h1>CloudFormation at AWS</h1></body>`),
		);

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, CLEAN_METADATA_SUMMARY_PATTERN);
	});

	it("reads the assembled redirect and the separately built Sunset register", () => {
		const mark = '<meta name="description" content="Amazon">';
		const result = inspectMetadata(
			buildFixture('<meta charset="utf-8">', {
				"dist/cloudsunset/index.html": mark,
				"dist/index.html": mark,
			}),
		);

		assert.equal(result.code, 1);
		assert.match(result.last, METADATA_FINDINGS_SUMMARY_PATTERN);
	});

	bindBuildAvailabilityCases();
});
