// Area parts load sequentially and only a complete current request can publish its result.
import { it } from "node:test";
import assert from "node:assert/strict";
import { loadAreas } from "../../../../../../src/cloudballoon/features/quiz/adapters/load-areas.mjs";

it("A single area or all areas load sequentially, with cancellation, supersession and failure", async () => {
	const rows = ["A", "B"];
	const calls = [];
	async function load(id) {
		calls.push(id);
		await Promise.resolve();
		calls.push("done " + id);
		return { id };
	}
	assert.deepEqual(await loadAreas({ ids: rows, load, current: () => true }), [
		{ id: "A" },
		{ id: "B" },
	]);
	assert.deepEqual(calls, ["A", "done A", "B", "done B"]);
	assert.deepEqual(await loadAreas({ ids: ["B"], load, current: () => true }), [
		{ id: "B" },
	]);
	assert.equal(
		await loadAreas({ ids: rows, load, current: () => false }),
		null,
	);
	let current = true;
	assert.equal(
		await loadAreas({
			ids: rows,
			load: async () => {
				current = false;
				return {};
			},
			current: () => current,
		}),
		null,
	);
	await assert.rejects(
		loadAreas({
			ids: rows,
			load: async (id) => {
				if (id === "B") throw Error(id);
				return { id };
			},
			current: () => true,
		}),
		/B/,
	);
});
