// lowers the existing lifted card rather than remounting it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintClearedCardLifts } from "../../../../../../src/cloudforest/features/table/views/card-presses.mjs";

it("lowers the existing lifted card rather than remounting it", () => {
	const changes = [];
	const card = { classList: { remove: (name) => changes.push(name) } };
	paintClearedCardLifts({}, () => [card]);
	assert.deepEqual(changes, ["picked"]);
});
