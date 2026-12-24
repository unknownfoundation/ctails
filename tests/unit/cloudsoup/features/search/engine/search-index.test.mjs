import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPreparedSearchIndex } from "../../../../../../src/cloudsoup/features/search/engine/search-index.mjs";

it("keeps area order and the order the data gives its services while retaining the first definition", () => {
	const definition = { text: "First meaning", ref: "sample.definition" };
	const card = (name, claims = []) => ({
		name: { text: name },
		shortName: { text: name },
		notes: [],
		formerNames: [],
		definitions: claims.map((claim) => ({ claim })),
	});
	const area = (id, services) => ({
		id,
		services,
		name: { text: id, ref: `${id}.name` },
	});
	const index = buildPreparedSearchIndex(
		[
			area("storage", [card("Z"), card("A", [definition])]),
			area("compute", []),
		],
		[],
		{
			resolveAreaCycle: (id) => (id === "storage" ? 1 : 2),
		},
	);
	assert.deepEqual(
		index.areas.map(({ headingId }) => headingId),
		["results-storage", "results-compute"],
	);
	assert.deepEqual(
		index.areas[0].cards.map(({ names }) => names),
		["z z", "a a"],
	);
	assert.equal(index.areas[0].cards[1].definition, definition);
});

it("retains the input card for markup without duplicating its status in the search record", () => {
	const card = {
		name: { text: "Service" },
		shortName: { text: "Short" },
		formerNames: [{ text: "Former" }],
		definitions: [],
		notes: [{ status: { value: "ending" } }, { status: { value: "ended" } }],
	};
	const index = buildPreparedSearchIndex(
		[
			{
				id: "area",
				name: { text: "Area", ref: "area.name" },
				services: [card],
			},
		],
		[],
		{
			resolveAreaCycle: () => 1,
		},
	);
	assert.equal(Object.hasOwn(index.areas[0].cards[0], "status"), false);
	assert.equal(index.areas[0].cards[0].card, card);
	assert.equal(index.areas[0].cards[0].names, "service short former");
});
