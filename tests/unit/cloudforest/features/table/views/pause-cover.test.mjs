// clears the paused owl without discarding the cover's other state.
import assert from "node:assert/strict";
import { it } from "node:test";
import { clearPauseOwl } from "../../../../../../src/cloudforest/features/table/views/pause-cover.mjs";

it("clears the paused owl without discarding the cover's other state", () => {
	const art = { dataset: { owlMood: "wake", owlEye: "left" } };
	const bubble = { textContent: "A pause for you." };
	clearPauseOwl({}, (selector) => (selector === ".pause-art" ? art : bubble));
	assert.deepEqual(art.dataset, { owlEye: "left" });
	assert.equal(bubble.textContent, "");
});
