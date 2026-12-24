import assert from "node:assert/strict";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { runLinks } from "../../../../check/links/links.mjs";
import { REPOSITORY_SCRATCH } from "../../../../shared/config/repository-scratch.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const TWO_LINKS_CLEAN_PATTERN = /2 links to pages read, 0 findings$/;
const ONE_LINK_CLEAN_PATTERN = /1 links to pages read, 0 findings$/;

const inspectLinks = (
	files,
	{ args = [], includeSourceCounts = false } = {},
) => {
	const selectedProduct = args.find((argument) => !argument.startsWith("--"));
	const context = buildCheckValues(files, selectedProduct, {
		includeSourceCounts,
	});
	const report = runLinks(context, {
		args,
		readSettings: buildSettingsReader(context),
		resolveAssemblyPath: (path) => resolve(context.root, path),
		hasBuiltFile: context.sources.exists,
	});
	return { ...report, last: report.lines.at(-1), stderr: report.problem ?? "" };
};

const SUNSET = "dist/cloudsunset/index.html";
const SOUP = "dist/cloudsoup/storage/index.html";
const SOUP_PAGE =
	'<html><body><article id="amazon-ebs">Block storage</article></body></html>';
const buildPageMarkup = (links) =>
	`<html><body>${links.map((href) => `<a href="${href}">x</a>`).join("")}</body></html>`;

const checkLinkAttributeDecoys = () => {
	for (const [context, markup] of [
		["visible prose", (text) => `<article>Block storage ${text}</article>`],
		["an HTML comment", (text) => `<!-- Example ${text} -->`],
		[
			"a script string",
			(text) => `<script>const example = 'Example ${text}';</script>`,
		],
		[
			"a quoted attribute value",
			(text) => `<p title='Example ${text}'>Storage</p>`,
		],
	]) {
		for (const attribute of ["href", "HREF"]) {
			it(`ignores ${attribute} in ${context} when counting real links`, () => {
				const source = buildPageMarkup([
					"../cloudsoup/storage/index.html",
				]).replace(
					"</body>",
					`${markup(`${attribute}="missing.html"`)}</body>`,
				);
				const result = inspectLinks({ [SUNSET]: source, [SOUP]: SOUP_PAGE });

				assert.deepEqual(result.lines, [
					"links: 2 built pages read, 1 links to pages read, 0 findings",
				]);
				assert.equal(result.code, 0, result.stderr);
			});
		}

		for (const attribute of ["id", "ID"]) {
			it(`refuses a fragment supplied only by ${attribute} in ${context}`, () => {
				const source = buildPageMarkup([
					"../cloudsoup/storage/index.html#Amazon-EBS",
					"../cloudsoup/storage/index.html#amazon-ebs",
				]);
				const target = SOUP_PAGE.replace(
					"</body>",
					`${markup(`${attribute}="Amazon-EBS"`)}</body>`,
				);
				const result = inspectLinks({ [SUNSET]: source, [SOUP]: target });

				assert.deepEqual(result.lines, [
					"links: dist/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#Amazon-EBS, and cloudsoup/storage/index.html holds no element #Amazon-EBS",
					"links: 2 built pages read, 2 links to pages read, 1 finding",
				]);
				assert.equal(result.code, 1, result.stderr);
			});
		}
	}
};

it("reports malformed fragment encoding and still checks the other links", () => {
	const destination = "../cloudsoup/storage/index.html";
	const valid = `${destination}#amazon%2Debs`;
	const lawful = inspectLinks({
		[SUNSET]: buildPageMarkup([valid]),
		[SOUP]: SOUP_PAGE,
	});
	assert.equal(lawful.code, 0);

	const result = inspectLinks({
		[SUNSET]: buildPageMarkup([`${destination}#%`, valid, "absent.html"]),
		[SOUP]: SOUP_PAGE,
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"links: dist/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#%, which has invalid fragment encoding",
		"links: dist/cloudsunset/index.html: links to absent.html, a page no site builds (cloudsunset/absent.html)",
		"links: 2 built pages read, 3 links to pages read, 2 findings",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("links check", () => {
	checkLinkAttributeDecoys();

	for (const attribute of ["href", "HREF"]) {
		it(`finds a missing relative target written with ${attribute}`, () => {
			const result = inspectLinks({
				[SUNSET]:
					buildPageMarkup(["../cloudsoup/storage/index.html"]) +
					`<a ${attribute}="../cloudsoup/Missing.html">Missing</a>`,
				[SOUP]: SOUP_PAGE,
			});

			assert.deepEqual(result.lines, [
				"links: dist/cloudsunset/index.html: links to ../cloudsoup/Missing.html, a page no site builds (cloudsoup/Missing.html)",
				"links: 2 built pages read, 2 links to pages read, 1 finding",
			]);
			assert.equal(result.code, 1, result.stderr);
		});
	}

	it("accepts a mixed-case relative path and exact fragment on an uppercase ID", () => {
		const result = inspectLinks({
			[SUNSET]: '<a href="../cloudsoup/Guide.html#Amazon-EBS">Storage</a>',
			"dist/cloudsoup/Guide.html":
				'<article ID="Amazon-EBS">Block storage</article>',
		});

		assert.deepEqual(result.lines, [
			"links: 2 built pages read, 1 links to pages read, 0 findings",
		]);
		assert.equal(result.code, 0, result.stderr);
	});

	it("keeps fragment values case-sensitive", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup(["../cloudsoup/storage/index.html#amazon-ebs"]),
			[SOUP]: '<article id="Amazon-EBS">Block storage</article>',
		});

		assert.deepEqual(result.lines, [
			"links: dist/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#amazon-ebs, and cloudsoup/storage/index.html holds no element #amazon-ebs",
			"links: 2 built pages read, 1 links to pages read, 1 finding",
		]);
		assert.equal(result.code, 1, result.stderr);
	});

	it("checks the assembled fragment even when a standalone copy holds it", () => {
		const source = buildPageMarkup([
			"../cloudsoup/storage/index.html#amazon-ebs",
		]);
		const run = (target) => {
			const root = {
				[SUNSET]: source,
				[SOUP]: SOUP_PAGE,
				"export/cloudsunset/index.html": source,
				"export/cloudsoup/storage/index.html": target,
			};

			return inspectLinks(root, { args: ["--assembled=export"] });
		};
		const planted = run('<article id="other">Block storage</article>');

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"links: export/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#amazon-ebs, and cloudsoup/storage/index.html holds no element #amazon-ebs",
			"links: 2 built pages read, 1 links to pages read, 1 finding",
		]);

		const lawful = run(SOUP_PAGE);

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"links: 2 built pages read, 1 links to pages read, 0 findings",
		);
	});

	it("finds a missing fragment in an assembly beneath ignored repository scratch", () => {
		const scratchFolder = REPOSITORY_SCRATCH.folder;
		const assembly = `${scratchFolder}/assembly`;
		const root = {
			".gitignore": `/${scratchFolder}/\n`,
			[SUNSET]: buildPageMarkup(["../cloudsoup/storage/index.html#amazon-ebs"]),
			[SOUP]: SOUP_PAGE,
			[`${assembly}/cloudsunset/index.html`]: buildPageMarkup([
				"../cloudsoup/storage/index.html#amazon-ebs",
			]),
			[`${assembly}/cloudsoup/storage/index.html`]:
				"<article>No matching fragment</article>",
		};
		const result = inspectLinks(root, {
			args: [`--assembled=${assembly}`],
		});

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`links: ${assembly}/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#amazon-ebs, and cloudsoup/storage/index.html holds no element #amazon-ebs`,
			"links: 2 built pages read, 1 links to pages read, 1 finding",
		]);
	});

	it("reads only the selected assembled product while resolving links across the assembly", () => {
		const root = {
			"dist/cloudsunset/index.html": buildPageMarkup([
				"../cloudsoup/storage/index.html#amazon-ebs",
			]),
			"dist/cloudsoup/storage/index.html": SOUP_PAGE,
			"dist/index.html": buildPageMarkup(["absent.html"]),
		};
		const run = inspectLinks(root, {
			args: ["--assembled=dist", "cloudsunset"],
			includeSourceCounts: true,
		});

		assert.equal(run.code, 0, run.stderr || run.last);
		assert.equal(
			run.last,
			"links: 1 built pages read, 1 links to pages read, 0 findings in cloudsunset, 0 source files",
		);
	});

	it("requires a folder for the assembly operand", () => {
		const missing = inspectLinks(
			{},
			{
				args: ["--assembled="],
			},
		);

		assert.equal(missing.code, 2);
		assert.equal(missing.stderr.trim(), "links: --assembled needs a folder");
	});

	it("finds a missing product in an export even when the root build has the page", () => {
		const bar = '<nav><a href="../cloudsoup/index.html">Cloud Soup</a></nav>';
		const root = {
			[SUNSET]: bar,
			"dist/cloudsoup/index.html": SOUP_PAGE,
			"export/cloudsunset/index.html": bar,
			"export/index.html": buildPageMarkup(["cloudsunset/index.html"]),
		};
		const result = inspectLinks(root, {
			args: [`--assembled=export`],
		});

		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.some((line) =>
				line.includes(
					"export/cloudsunset/index.html: links to ../cloudsoup/index.html",
				),
			),
		);
		assert.equal(
			result.last,
			"links: 2 built pages read, 2 links to pages read, 1 finding",
		);
	});

	it("passes a link to another site's page that its build wrote, and to an element that page holds", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup(["../cloudsoup/storage/index.html#amazon-ebs"]),
			[SOUP]: SOUP_PAGE,
		});

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"links: 2 built pages read, 1 links to pages read, 0 findings",
		);
	});

	it("finds a link to a page no site builds, with its page and its link", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup([
				"../cloudsoup/compute/index.html#aws-amplify",
			]),
			[SOUP]: SOUP_PAGE,
		});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: dist/cloudsunset/index.html: links to ../cloudsoup/compute/index.html#aws-amplify, a page no site builds (cloudsoup/compute/index.html)",
			),
		);
	});

	it("finds a link whose anchor names no element of the page it leads to", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup(["../cloudsoup/storage/index.html#amazon-s3"]),
			[SOUP]: SOUP_PAGE,
		});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.some((line) =>
				line.includes(
					"and cloudsoup/storage/index.html holds no element #amazon-s3",
				),
			),
		);
	});

	it("finds a link that leaves the built root", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup(["../../outside/index.html"]),
			[SOUP]: SOUP_PAGE,
		});

		assert.ok(
			result.lines.some((line) =>
				line.includes(
					"links to ../../outside/index.html, a page no site builds",
				),
			),
		);
	});

	it("passes a link to a page of its own site, and a link with a query", () => {
		const files = {
			"dist/cloudforest/index.html": buildPageMarkup([
				"deck.html?game=last-card",
				"index.html",
			]),
			"dist/cloudforest/deck.html": "<html><body></body></html>",
		};
		const result = inspectLinks(files);

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, TWO_LINKS_CLEAN_PATTERN);
	});

	it("ignores an invalid page link in the other site's build when a site is selected", () => {
		const root = {
			[SUNSET]: buildPageMarkup(["absent.html"]),
			[SOUP]: buildPageMarkup(["index.html"]),
		};

		const result = inspectLinks(root, { args: ["cloudsoup"] });

		assert.equal(result.code, 0, result.stderr);
		assert.equal(
			result.last,
			"links: 1 built pages read, 1 links to pages read, 0 findings in cloudsoup",
		);
	});

	it("reads no link out, link within the page, file that is no page or gap as a link to a page", () => {
		const result = inspectLinks({
			[SUNSET]: buildPageMarkup([
				"https://aws.amazon.com/x.html",
				"#top",
				"../shared/fonts/fonts.css",
				"[needs copy: the address]",
				"../cloudsoup/storage/index.html",
			]),
			[SOUP]: SOUP_PAGE,
		});

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, ONE_LINK_CLEAN_PATTERN);
	});

	it("ends red, with the reason, on a tree with no built page", () => {
		const result = inspectLinks({ "src/cloudsoup/x.mjs": "// x\n" });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: read no built pages: no site has a built page (build the sites)",
			),
		);
	});

	it("ends red, with the reason, where no built page links to a page", () => {
		const result = inspectLinks({ [SOUP]: SOUP_PAGE });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: read no links to pages: no built page links to a page",
			),
		);
	});
});
