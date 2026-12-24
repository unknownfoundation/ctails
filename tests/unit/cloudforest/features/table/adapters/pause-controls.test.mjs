// recognizes a press on a nested pause control.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPausePointer } from "../../../../../../src/cloudforest/features/table/adapters/pause-controls.mjs";

it("recognizes a press on a nested pause control", () => {
	const pause = {};
	const target = {
		closest: (selector) =>
			selector.startsWith("#pause,#lamp,#") ? pause : null,
	};
	assert.equal(readPausePointer({ target }), pause);
	assert.equal(readPausePointer({ target: {} }), undefined);
});
