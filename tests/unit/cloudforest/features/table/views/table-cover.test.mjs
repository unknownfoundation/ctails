// waits for the open question's animation to finish.
import assert from "node:assert/strict";
import { it } from "node:test";
import { isQuestionReady } from "../../../../../../src/cloudforest/features/table/views/table-cover.mjs";

it("waits for the open question's animation to finish", () => {
	assert.equal(
		isQuestionReady({ hidden: false, getAnimations: () => [{}] }),
		false,
	);
	assert.equal(
		isQuestionReady({ hidden: false, getAnimations: () => [] }),
		true,
	);
	assert.equal(
		isQuestionReady({
			hidden: true,
			getAnimations: () => assert.fail("The question is hidden"),
		}),
		false,
	);
});
