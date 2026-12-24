import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";

const app = new URL("../../../../../src/cloudsunset/", import.meta.url);

const read = (name) =>
	readFileSync(resolveSourceUrl(new URL(name, app)), "utf8");

const byId = new Map(
	[...listMarkupNodes(parseHtml(read("../../dist/cloudsunset/index.html")))]
		.filter((node) => node.attributes?.id)
		.map((node) => [node.attributes.id, node]),
);

const entries = ["entries", "versions", "renames"].flatMap((series) =>
	JSON.parse(read(`../../data/cloudsunset/register/${series}.json`)),
);

describe("Cloud Sunset entry web search", () => {
	it("places one web search after every entry's published source links", () => {
		assert.ok(entries.length > 0);
		for (const { id } of entries) {
			const links = [...listMarkupNodes(byId.get(`${id}-card`))].filter(
				(node) => node.name === "a",
			);
			assert.deepEqual(
				links.filter((node) =>
					Object.hasOwn(node.attributes, "data-web-search"),
				),
				[links.at(-1)],
				id,
			);
		}
	});

	it("publishes each retirement state in the ready-to-open prompt", () => {
		for (const [id, state] of [
			["infrastructure-composer", "Ends"],
			["chime-sdk-sip-media-application", "Closed to new customers"],
			["pinpoint", "Ended"],
			["quicksight-rename", "Renamed"],
		]) {
			const link = [...listMarkupNodes(byId.get(`${id}-card`))].find(
				(node) => node.attributes?.["data-web-search"] === "entry",
			);
			assert.ok(
				new URL(link.attributes.href).searchParams
					.get("q")
					.includes(`(${state}`),
			);
		}
	});
});
