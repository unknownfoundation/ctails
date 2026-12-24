// sets the seat's place and hides the unused seat.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintSeatPosition } from "../../../../../../src/cloudforest/features/table/views/seat-presentation.mjs";

it("sets the seat's place and hides the unused seat", () => {
	const seat = { dataset: {} };
	paintSeatPosition(seat, "top", true);
	assert.deepEqual(seat, { dataset: { at: "top" }, hidden: true });
});
