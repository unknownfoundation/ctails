import { it } from "node:test";
import { calculateBoxDistance } from "../../../../../../../src/cloudforest/features/table/engine/layout/table-geometry.mjs";
import assert from "node:assert/strict";

it("measures the diagonal gap when both axes are clear", () => {
	const first = { x: 0, y: 0, width: 2, height: 2 };
	const second = { x: 5, y: 6, width: 2, height: 2 };
	assert.equal(calculateBoxDistance(first, second), 5);
});
