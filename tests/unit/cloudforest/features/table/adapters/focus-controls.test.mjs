// rejects disabled and inert controls before checking visibility.
import assert from "node:assert/strict";
import { it } from "node:test";
import { isVisiblePlayTarget } from "../../../../../../src/cloudforest/features/table/adapters/focus-controls.mjs";

it("rejects disabled and inert controls before checking visibility", () => {
	const control = (inert, disabled) => ({
		closest: () => (inert ? {} : null),
		matches: () => disabled,
		checkVisibility: () => {
			assert.equal(inert || disabled, false);
			return true;
		},
	});
	assert.equal(isVisiblePlayTarget(control(false, false)), true);
	assert.equal(isVisiblePlayTarget(control(true, false)), false);
	assert.equal(isVisiblePlayTarget(control(false, true)), false);
});
