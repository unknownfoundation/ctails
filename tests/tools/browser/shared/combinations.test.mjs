// The labels identify the inputs on a failing layout.
import assert from "node:assert/strict";
import { it } from "node:test";

it("S1.17 yields each combination of named axes once with a readable label", async () => {
	const { combinations } = await import(
		"../../../browser/shared/combinations.mjs"
	);
	assert.deepEqual(
		[...combinations({ game: ["ladder", "flash"], seats: [1, 2] })],
		[
			{ game: "ladder", seats: 1, label: "game=ladder, seats=1" },
			{ game: "ladder", seats: 2, label: "game=ladder, seats=2" },
			{ game: "flash", seats: 1, label: "game=flash, seats=1" },
			{ game: "flash", seats: 2, label: "game=flash, seats=2" },
		],
	);
	assert.deepEqual([...combinations({ seats: [] })], []);
});
