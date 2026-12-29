import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildReviewSites } from "../../../design-system/build-review-sites.mjs";
import { buildScratchRoot } from "../../../shared/testing/test-scratch.mjs";
import { ROOT } from "../../../../src/shared/build/source-files.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../src/shared/build/html.mjs";
import {
	buildAreaPagePath,
	buildCardPagePath,
	sunsetPage,
} from "../../../../src/cloudsoup/build/paths.mjs";

const storage = "storage";
const service = "amazon-s3";

const readingClasses = (root, path) => {
	const document = parseHtml(readFileSync(join(root, path), "utf8"));
	const article = [...listMarkupNodes(document)].find(
		(node) => node.name === "article" || node.attributes?.class === "overview",
	);
	assert.ok(article, path);
	return new Set(
		[...listMarkupNodes(article)].flatMap(
			(node) => node.attributes?.class?.split(" ") ?? [],
		),
	);
};

it("uses the sample only where one exists and leaves the site's cards intact", (context) => {
	const { root } = buildScratchRoot("design-system-", context);
	const dist = join(root, "dist");
	const folder = join(ROOT, "data", "cloudsoup", "cards");
	const original = readFileSync(join(folder, "storage.json"));
	const entries = JSON.parse(
		readFileSync(
			join(ROOT, "data", "cloudsunset", "register", "entries.json"),
			"utf8",
		),
	);

	buildReviewSites(["cloudsoup", "cloudsunset"], { root: ROOT, dist });

	assert.deepEqual(readFileSync(join(folder, "storage.json")), original);
	const register = readFileSync(join(dist, sunsetPage), "utf8");
	for (const { id } of entries) assert.ok(register.includes(`id="${id}"`), id);
	const pages = [
		buildAreaPagePath(storage),
		buildCardPagePath(storage, service),
		buildCardPagePath(storage, "aws-elastic-disaster-recovery"),
	];
	assert.deepEqual(
		new Set(
			readdirSync(join(dist, "cloudsoup"), { recursive: true }).filter((file) =>
				file.endsWith("/index.html"),
			),
		),
		new Set(pages.map((path) => path.slice("cloudsoup/".length))),
	);
	const sample = new Set(
		pages.flatMap((page) => [...readingClasses(dist, page)]),
	);
	const required = new Set();
	for (const file of readdirSync(folder)) {
		const area = file.slice(0, -".json".length);
		const cards = JSON.parse(readFileSync(join(folder, file), "utf8"));
		const production = join(ROOT, "dist");
		for (const path of [
			buildAreaPagePath(area),
			...cards.map(({ id }) => buildCardPagePath(area, id)),
		]) {
			for (const name of readingClasses(production, path)) required.add(name);
		}
	}
	// A card with Choosing has no use for its invisible legacy anchor.
	required.delete("section-alias");
	assert.deepEqual([...required.difference(sample)], []);
});
