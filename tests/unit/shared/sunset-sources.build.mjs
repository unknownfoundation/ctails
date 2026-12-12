// Exercise the Sunset handoff against every entry supplied to the published register.
import { resolveSourceUrl } from "../../lib/roots.mjs";
import { sourcePageAddress } from "../../../src/shared/views/sources/source-links.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, textOf, walk } from "../../../scripts/check/html.mjs";

const app = new URL("../../../src/cloudsunset/", import.meta.url);
const read = (name) =>
	readFileSync(resolveSourceUrl(new URL(name, app)), "utf8");
const names = ["entries", "versions", "renames"];
// the fields that hold an address of a link, in the order the page lists them, with the name of each link
const kinds = [
	"card",
	"page",
	"listed_on",
	"support_page",
	"guide",
	"announcement",
	"related_announcement",
];
const PAGE_NAMES = {
	documentation: "AWS page",
	"lifecycle-list": "AWS lifecycle list",
	support: "AWS support page",
};
const FIELD_NAMES = {
	card: "Cloud Soup",
	listed_on: "AWS lifecycle list",
	support_page: "AWS support policy or schedule",
	guide: "Migration guide",
	announcement: "AWS announcement",
	related_announcement: "Further reading",
};
const items = names.flatMap((name) =>
	JSON.parse(read("../../data/cloudsunset/register/" + name + ".json")),
);
const byId = new Map(
	[...walk(parse(read("../../dist/cloudsunset/index.html")))]
		.filter((node) => node.attributes?.id)
		.map((node) => [node.attributes.id, node]),
);

describe("Cloud Sunset source adoption", () => {
	it("SM.01 D12 publishes each retirement state in the ready-to-open prompt", () => {
		for (const [id, state] of [
			["infrastructure-composer", "Ends"],
			["chime-sdk-sip-media-application", "Closed to new customers"],
			["pinpoint", "Ended"],
			["quicksight-rename", "Renamed"],
		]) {
			const link = [...walk(byId.get(id + "-card"))].find(
				(node) => node.attributes?.["data-web-search"] === "entry",
			);
			assert.ok(
				new URL(link.attributes.href).searchParams
					.get("q")
					.includes("(" + state),
			);
		}
	});

	it("keeps every published address, in the order of the page and under the name of what its page is", () => {
		const counts = Object.fromEntries(kinds.map((kind) => [kind, 0]));
		for (const item of items) {
			const { record } = item;
			const held = { ...record, card: item.card };
			const expected = [];
			for (const kind of kinds) {
				const address = held[kind] && sourcePageAddress(held[kind]);
				if (!address || expected.some(([seen]) => seen === address)) continue;
				expected.push([
					address,
					kind === "page"
						? PAGE_NAMES[record.page_role ?? "documentation"]
						: FIELD_NAMES[kind],
				]);
				counts[kind]++;
			}
			const anchors = [...walk(byId.get(item.id + "-card"))].filter(
				(node) => node.name === "a",
			);
			const webSearches = anchors.filter((node) =>
				Object.hasOwn(node.attributes, "data-web-search"),
			);
			assert.deepEqual(
				webSearches,
				[anchors.at(-1)],
				item.id + " has one final web search link",
			);
			const builtLinks = anchors.filter(
				(node) => !Object.hasOwn(node.attributes, "data-web-search"),
			);
			assert.deepEqual(
				builtLinks.map((node) => [node.attributes.href, textOf(node)]),
				expected,
				item.id,
			);
			assert.equal(
				builtLinks.find(
					(node) => node.attributes["data-stands-on"] === "announcement",
				)?.attributes.href,
				record.stands_on === "announcement"
					? sourcePageAddress(record.announcement)
					: undefined,
				item.id,
			);
		}
		assert.equal(items.length, 142);
		assert.deepEqual(counts, {
			card: 10,
			page: 136,
			listed_on: 73,
			support_page: 3,
			guide: 1,
			announcement: 6,
			related_announcement: 19,
		});
	});
});
