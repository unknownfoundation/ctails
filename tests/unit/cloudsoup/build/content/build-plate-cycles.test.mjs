import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPlateCycles } from "../../../../../src/cloudsoup/build/content/build-plate-cycles.mjs";

it("wraps area colours in index order", () => {
	const areas = ["one", "two", "three", "four", "five"].map((id) => ({
		id,
		groups: [],
	}));
	const { resolveAreaCycle } = buildPlateCycles(areas);
	assert.deepEqual(
		areas.map(({ id }) => resolveAreaCycle(id)),
		[1, 2, 3, 4, 1],
	);
	assert.throws(() => resolveAreaCycle("absent"), /holds no area absent/);
});

it("starts each area's groups at the same first colour", () => {
	const { groupCycleById } = buildPlateCycles([
		{ id: "one", groups: ["a", "b", "c", "d", "e"].map((id) => ({ id })) },
		{ id: "two", groups: [{ id: "f" }] },
	]);
	assert.deepEqual([...groupCycleById.values()], [2, 1, 3, 4, 2, 2]);
});
