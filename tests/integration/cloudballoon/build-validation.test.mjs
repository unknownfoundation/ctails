// The site build must refuse malformed input before publishing the reading page.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import {
	buildSiteArchive,
	runSite,
} from "../../../scripts/shared/testing/fixtures/site-archive.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";

const ID_CATALOGUE_PATTERN = /id="catalogue">([^<]+)</;

const build = (root) =>
	runSite(root, "scripts/build/product/product.mjs", "cloudballoon");

for (const { name, file, change, diagnostic } of [
	{
		name: "a family Search the web template with missing slots",
		file: "src/shared/locales/search.mjs",
		change(source) {
			const words = readSourceRecord(source);
			words.webSearch.section.template = "{service}";
			return renderSourceRecord(words);
		},
		diagnostic: /Invalid family Search the web catalogue: section.template/,
	},
	{
		name: "duplicate IDs in the assembled page",
		file: "src/cloudballoon/build/templates/page.mjs",
		change: (source) =>
			source.replace(
				'<main id="round"',
				'<span id="home-heading" hidden></span><main id="round"',
			),
		diagnostic: /duplicate id home-heading/,
	},
	{
		name: "a logo missing its animated aerostat group",
		file: join(PAGE_ASSETS.logos, "cloud-balloon.svg"),
		change: (source) =>
			source.replace(
				'transform="translate(44 3)',
				'transform="translate(43 3)',
			),
		diagnostic: /logo cloud-balloon.svg has no aerostat group/,
	},
]) {
	it(`the Balloon build refuses ${name}`, (test) => {
		const root = buildSiteArchive(test);
		const path = join(root, file);
		const original = readFileSync(path, "utf8");
		const changed = change(original);
		assert.notEqual(changed, original);
		writeFileSync(path, changed);

		const run = build(root);

		assert.equal(run.status, 1);
		assert.match(run.stderr, diagnostic);
	});
}

it("the Balloon build counts the published areas and available questions", (test) => {
	const root = buildSiteArchive(test);
	const run = build(root);
	assert.equal(run.status, 0, run.stderr);

	const html = readFileSync(join(root, "dist/cloudballoon/index.html"), "utf8");
	const catalogue = JSON.parse(html.match(ID_CATALOGUE_PATTERN)[1]);
	const ids = JSON.parse(gunzipSync(Buffer.from(catalogue.areaIds, "base64")));
	const areas = catalogue.rows.filter((area) => area !== "all");
	const questions = areas.flatMap((area) => ids[area]).length;
	assert.ok(
		run.stdout.includes(
			`cloudballoon: ${areas.length} areas, ${questions} questions,`,
		),
	);
});
