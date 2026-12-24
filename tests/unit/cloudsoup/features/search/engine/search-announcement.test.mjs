import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSearchAnnouncement } from "../../../../../../src/cloudsoup/features/search/engine/search-announcement.mjs";

const words = {
	found: "{n} found for “{q}”",
	empty: "No service matches “{word}”.",
	emptyHead: "Empty",
};

it("keeps literal query characters when reporting a combined hit count", () => {
	assert.deepEqual(
		buildSearchAnnouncement({
			words,
			query: "$& {word}",
			cardCount: 2,
			retirements: [{ name: "Retired" }],
		}),
		{
			found: "3 found for “$& {word}”",
			announcement: "3 found for “$& {word}” Retired",
			empty: null,
		},
	);
});

it("reads retirement-only result names without a card count", () => {
	assert.deepEqual(
		buildSearchAnnouncement({
			words,
			query: "archive",
			cardCount: 0,
			retirements: [{ name: "Retired" }],
		}),
		{
			found: "",
			announcement: "Retired",
			empty: null,
		},
	);
});

it("announces the empty shelf and the exact search phrase when no results match", () => {
	assert.deepEqual(
		buildSearchAnnouncement({
			words,
			query: "Archive",
			cardCount: 0,
			retirements: [],
		}),
		{
			found: "",
			announcement: "Empty No service matches “Archive”.",
			empty: "No service matches “Archive”.",
		},
	);
});
