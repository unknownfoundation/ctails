import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPreparedSearchIndex } from "../../../../../../src/cloudsoup/features/search/engine/search-index.mjs";

it("keeps area order while sorting services by name and retaining the first definition", () => {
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
		name: { text: id, ref: id + ".name" },
	});
	const index = buildPreparedSearchIndex(
		[
			area("storage", [card("Z"), card("A", [definition])]),
			area("compute", []),
		],
		[],
		{
			resolveAreaCycle: (id) => (id === "storage" ? 1 : 2),
			compareNames: new Intl.Collator("en").compare,
		},
	);
	assert.deepEqual(
		index.areas.map(({ headingId }) => headingId),
		["results-storage", "results-compute"],
	);
	assert.deepEqual(
		index.areas[0].cards.map(({ names }) => names),
		["a a", "z z"],
	);
	assert.equal(index.areas[0].cards[0].definition, definition);
});

it("records the first whole-service retirement status beside its searchable names", () => {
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
			compareNames: () => 0,
		},
	);
	assert.equal(index.areas[0].cards[0].status, "ending");
	assert.equal(index.areas[0].cards[0].names, "service short former");
});
