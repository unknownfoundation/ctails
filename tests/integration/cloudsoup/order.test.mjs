// The adapter, overview and side column preserve the order of the site records.
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import {
	readFixtureProductRecord,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

const DIST = fileURLToPath(
	new URL("../../../dist/cloudsoup/", import.meta.url),
);

const GROUP_IN_OVERVIEW =
	/<section class="overview-group" data-group="([^"]+)"/g;

const CARD_IN_OVERVIEW =
	/<a class="overview-service-link" href="([^"/]+)\/index.html"/g;

const TERMS_PATH = "/cloudsoup/terms/index.html";

const record = (path) => readFixtureProductRecord("cloudsoup", `${path}.json`);

const index = record("index");

const { pages } = readPageRegistry(
	resolveSourceUrl("src/cloudsoup/page-registry.mjs"),
);

const expectedOrder = (id) => {
	const cards = record(`cards/${id}`);
	return record(`areas/${id}`).groups.map((group) => ({
		id: group.id,
		services: cards
			.filter((card) => card.group === group.id)
			.sort((a, b) => a.name.text.localeCompare(b.name.text, "en"))
			.map((card) => card.id),
	}));
};

const page = (path) => {
	assert.ok(
		existsSync(`${DIST}${path}`),
		`${path} is not built (node scripts/build/product/product.mjs cloudsoup)`,
	);
	return readFileSync(`${DIST}${path}`, "utf8");
};

describe("the order of Cloud Soup", () => {
	it("hands the areas in the index's order, and each area's groups and services in the order of the page records", () => {
		assert.deepEqual(
			AREAS.map((a) => a.id),
			index.areas,
		);
		for (const area of AREAS) {
			const expected = expectedOrder(area.id);
			assert.deepEqual(
				area.groups.map((g) => g.id),
				expected.map((g) => g.id),
				area.id,
			);
			assert.deepEqual(
				area.groups.map((g) => g.services.map((s) => s.id)),
				expected.map((g) => g.services),
				area.id,
			);
			assert.deepEqual(
				area.services.map((s) => s.id),
				expected.flatMap((g) => g.services),
				area.id,
			);
		}
	});

	it("builds each overview's groups and its rows in that order", () => {
		for (const area of AREAS.filter((a) => a.form === "full")) {
			const html = page(`${area.id}/index.html`);
			const expected = expectedOrder(area.id);
			assert.deepEqual(
				[...html.matchAll(GROUP_IN_OVERVIEW)].map((m) => m[1]),
				expected.map((g) => g.id),
				area.id,
			);
			assert.deepEqual(
				[...html.matchAll(CARD_IN_OVERVIEW)].map((m) => m[1]),
				expected.flatMap((g) => g.services),
				area.id,
			);
		}
	});

	it("the side column omits Terms on every page and lists the areas in index order", () => {
		const sidebars = Object.keys(pages).map((path) => {
			const nodes = [
				...listMarkupNodes(parseHtml(page(path.slice("cloudsoup/".length)))),
			];
			const sidebar = nodes.find((node) => node.attributes?.id === "side");
			const links = [...listMarkupNodes(sidebar)].filter(
				(node) => node.name === "a",
			);
			return { path, links };
		});
		assert.deepEqual(
			sidebars
				.filter(({ path, links }) =>
					links.some(
						(link) =>
							readTextContent(link).trim() === "Terms" ||
							new URL(link.attributes.href, `https://site.test/${path}`)
								.pathname === TERMS_PATH,
					),
				)
				.map(({ path }) => path),
			[],
			"the side column links to Terms",
		);
		assert.ok(sidebars.length >= index.areas.length);
		for (const { path, links } of sidebars) {
			const areas = links.filter(
				(link) => link.parent?.attributes?.["data-area"],
			);
			assert.deepEqual(
				areas.map((link) => link.parent.attributes["data-area"]),
				index.areas,
				path,
			);
		}
	});
});
