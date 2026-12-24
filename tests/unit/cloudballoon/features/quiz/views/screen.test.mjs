import assert from "node:assert/strict";
import { it } from "node:test";
import { paintScreen } from "../../../../../../src/cloudballoon/features/quiz/views/screen.mjs";

it("replaces the displayed screen while retaining other world attributes", () => {
	const world = { dataset: { state: "question", skyPointer: "" } };

	paintScreen(world, "wrong");

	assert.deepEqual(world.dataset, { state: "wrong", skyPointer: "" });
});
