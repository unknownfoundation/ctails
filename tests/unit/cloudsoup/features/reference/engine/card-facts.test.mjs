import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareCardFacts } from "../../../../../../src/cloudsoup/features/reference/engine/card-facts.mjs";

it("keeps each figure with its own shareable fact addresses in order", () => {
	const figure = {
		facts: ["card/first", "card/second"],
		condition: "for requests",
	};
	assert.deepEqual(prepareCardFacts({ numbers: [figure] }), {
		tracks: 1,
		figures: [{ figure, anchors: ["card_2f_first", "card_2f_second"] }],
	});
});
