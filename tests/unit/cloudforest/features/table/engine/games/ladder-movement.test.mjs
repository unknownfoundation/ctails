import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveLadderMovement } from "../../../../../../../src/cloudforest/features/table/engine/games/ladder-movement.mjs";

it("names an increase, a decrease and an unchanged rung", () => {
	assert.deepEqual([2, -2, 0].map(resolveLadderMovement), [
		"up",
		"down",
		"stay",
	]);
});
