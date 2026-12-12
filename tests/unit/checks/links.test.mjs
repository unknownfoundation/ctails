// Unit tests of the links check (scripts/check/links.mjs), on made trees. Claims, from its rule:
//   1. A relative link of a built page to a page resolves under the built root (the union of the sites' dist folders): a
//      link to a page no site builds is a finding that names the page and the link.
//   2. A link's #id must name an element of the page it leads to; an id that page lacks is a finding.
//   3. A link to a page of its own site, a link with a query, and a link to a page that holds the id are green.
//   4. A link out, a link within the page, a link to a file that is no page and a gap waiting for its address are not
//      read as links to pages.
//   5. The count line says how many built pages and links to pages it read; a tree with no built page, or whose pages
//      link to no page, ends red with the reason.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const SUNSET = "dist/cloudsunset/index.html";
const SOUP = "dist/cloudsoup/storage/index.html";
const SOUP_PAGE =
	'<html><body><article id="amazon-ebs">Block storage</article></body></html>';
const page = (links) =>
	`<html><body>${links.map((href) => `<a href="${href}">x</a>`).join("")}</body></html>`;

describe("links check", () => {
	after(removeTrees);

	it("N150 checks the assembled fragment even when a standalone copy holds it", () => {
		const source = page(["../cloudsoup/storage/index.html#amazon-ebs"]);
		const run = (target) => {
			const root = makeTree({
				[SUNSET]: source,
				[SOUP]: SOUP_PAGE,
				"dist/cloudsunset/index.html": source,
				"dist/cloudsoup/storage/index.html": target,
			});
			return runCheck("links", root, [`--assembled=${root}/dist`]);
		};
		const planted = run('<article id="other">Block storage</article>');
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			"links: dist/cloudsunset/index.html: links to ../cloudsoup/storage/index.html#amazon-ebs, and cloudsoup/storage/index.html holds no element #amazon-ebs",
			"links: 2 built pages read, 1 links to pages read, 1 finding",
		]);
		const lawful = run(SOUP_PAGE);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"links: 2 built pages read, 1 links to pages read, 0 findings",
		);
	});

	it("reads only the selected assembled product while resolving links across the assembly", () => {
		const root = makeTree({
			[SUNSET]: page(["absent.html"]),
			"dist/cloudsunset/index.html": page([
				"../cloudsoup/storage/index.html#amazon-ebs",
			]),
			"dist/cloudsoup/storage/index.html": SOUP_PAGE,
			"dist/index.html": page(["absent.html"]),
		});
		const script = fileURLToPath(
			new URL("../../../scripts/check/links.mjs", import.meta.url),
		);
		const run = spawnSync(
			process.execPath,
			[script, "--assembled=dist", "cloudsunset", "--root=" + root],
			{ cwd: root, encoding: "utf8" },
		);
		assert.equal(run.status, 0, run.stderr || run.stdout);
		assert.equal(
			run.stdout.trim(),
			"links: 1 built pages read, 1 links to pages read, 0 findings in cloudsunset, 0 source files",
		);
	});

	it("requires a folder for the assembly operand", () => {
		const missing = runCheck("links", makeTree(), ["--assembled="]);
		assert.equal(missing.code, 2);
		assert.equal(missing.stderr.trim(), "links: --assembled needs a folder");
	});

	it("finds a missing product in an export even when the root build has the page", () => {
		const bar = '<nav><a href="../cloudsoup/index.html">Cloud Soup</a></nav>';
		const root = makeTree({
			[SUNSET]: bar,
			"dist/cloudsoup/index.html": SOUP_PAGE,
			"export/cloudsunset/index.html": bar,
			"export/index.html": page(["cloudsunset/index.html"]),
		});
		const result = runCheck("links", root, [`--assembled=${root}/export`]);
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
		const result = runCheck(
			"links",
			makeTree({
				[SUNSET]: page(["../cloudsoup/storage/index.html#amazon-ebs"]),
				[SOUP]: SOUP_PAGE,
			}),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"links: 2 built pages read, 1 links to pages read, 0 findings",
		);
	});

	it("finds a link to a page no site builds, with its page and its link", () => {
		const result = runCheck(
			"links",
			makeTree({
				[SUNSET]: page(["../cloudsoup/compute/index.html#aws-amplify"]),
				[SOUP]: SOUP_PAGE,
			}),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: dist/cloudsunset/index.html: links to ../cloudsoup/compute/index.html#aws-amplify, a page no site builds (cloudsoup/compute/index.html)",
			),
		);
	});

	it("finds a link whose anchor names no element of the page it leads to", () => {
		const result = runCheck(
			"links",
			makeTree({
				[SUNSET]: page(["../cloudsoup/storage/index.html#amazon-s3"]),
				[SOUP]: SOUP_PAGE,
			}),
		);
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
		const result = runCheck(
			"links",
			makeTree({
				[SUNSET]: page(["../../outside/index.html"]),
				[SOUP]: SOUP_PAGE,
			}),
		);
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
			"dist/cloudforest/index.html": page([
				"deck.html?game=last-card",
				"index.html",
			]),
			"dist/cloudforest/deck.html": "<html><body></body></html>",
		};
		const result = runCheck("links", makeTree(files));
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, /2 links to pages read, 0 findings$/);
	});

	it("reads no link out, link within the page, file that is no page or gap as a link to a page", () => {
		const result = runCheck(
			"links",
			makeTree({
				[SUNSET]: page([
					"https://aws.amazon.com/x.html",
					"#top",
					"../shared/fonts/fonts.css",
					"[needs copy: the address]",
					"../cloudsoup/storage/index.html",
				]),
				[SOUP]: SOUP_PAGE,
			}),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.match(result.last, /1 links to pages read, 0 findings$/);
	});

	it("ends red, with the reason, on a tree with no built page", () => {
		const result = runCheck(
			"links",
			makeTree({ "src/cloudsoup/x.mjs": "// x\n" }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: read no built pages: no site has a built page (build the sites)",
			),
		);
	});

	it("ends red, with the reason, where no built page links to a page", () => {
		const result = runCheck("links", makeTree({ [SOUP]: SOUP_PAGE }));
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"links: read no links to pages: no built page links to a page",
			),
		);
	});
});
