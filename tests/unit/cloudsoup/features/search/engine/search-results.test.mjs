import assert from "node:assert/strict";
import { it } from "node:test";
import { selectSearchResults as searchResults } from "../../../../../../src/cloudsoup/features/search/engine/search-results.mjs";

it("keeps the matching retirement when a card matches the same query", () => {
	const card = {
		names: "workflow service",
		definition: "data pipeline orchestration",
	};
	const retirement = { name: "retired data pipeline" };
	const area = {
		id: "analytics",
		cards: [card, { names: "unrelated", definition: "" }],
	};
	const results = searchResults(
		{ areas: [area], uncovered: [retirement, { name: "unrelated" }] },
		"",
		"data pipeline",
	);
	assert.deepEqual(results, {
		groups: [{ area, hits: [card] }],
		total: 1,
		uncovered: [retirement],
	});
});

it("puts matching cards in the current area before matches in another area", () => {
	const earlier = {
		id: "analytics",
		cards: [{ names: "data pipeline", definition: "" }],
	};
	const current = {
		id: "storage",
		cards: [{ names: "object storage", definition: "data pipeline input" }],
	};
	const results = searchResults(
		{ areas: [earlier, current], uncovered: [] },
		current.id,
		"data pipeline",
	);
	assert.deepEqual(results.groups, [
		{ area: current, hits: current.cards },
		{ area: earlier, hits: earlier.cards },
	]);
	assert.equal(results.total, 2);
});
