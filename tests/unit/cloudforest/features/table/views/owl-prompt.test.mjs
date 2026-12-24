import assert from "node:assert/strict";
import { it } from "node:test";
import { paintClearedOwlSpeech } from "../../../../../../src/cloudforest/features/table/views/owl-prompt.mjs";

it("clears every running speech animation before the next prompt", () => {
	const cancelled = [];
	const speech = {
		getAnimations: () =>
			[1, 2].map((id) => ({ cancel: () => cancelled.push(id) })),
	};
	paintClearedOwlSpeech(speech);
	assert.deepEqual(cancelled, [1, 2]);
});
