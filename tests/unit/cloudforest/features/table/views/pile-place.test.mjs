// enables only the handed-in suits.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintSuitControls } from "../../../../../../src/cloudforest/features/table/views/pile-place.mjs";

it("enables only the handed-in suits", () => {
	const suits = [{ dataset: { suit: "cone" } }, { dataset: { suit: "leaf" } }];
	paintSuitControls({}, () => suits, ["leaf"]);
	assert.deepEqual(
		suits.map((button) => button.disabled),
		[true, false],
	);
});
