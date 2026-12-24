import assert from "node:assert/strict";
import { it } from "node:test";
import { buildCardNumbers } from "../../../../../../src/cloudsoup/features/reference/engine/build-card-numbers.mjs";

it("keeps each figure with its own shareable fact addresses in order", () => {
	const figure = {
		facts: ["card/first", "card/second"],
		condition: "for requests",
	};
	assert.deepEqual(buildCardNumbers({ numbers: [figure] }), {
		heading: "h3",
		tracks: 1,
		figures: [{ figure, anchors: ["card_2f_first", "card_2f_second"] }],
	});
});
