import assert from "node:assert/strict";
import test from "node:test";
import {
	buildRegisterModel,
	calculateLinePosition,
} from "../../../../../src/cloudsunset/build/content/register-model.mjs";

test("maps checked-day quarters to the same calendar end around mid-November", () => {
	const group = buildRegisterModel("2026-11-16").groups[0];
	assert.equal(group.last, "2026-12-31");
});

test("the line positions for far past and far future use the window endpoints", () => {
	assert.deepEqual(
		[calculateLinePosition("1900-01-01"), calculateLinePosition("2100-01-01")],
		["0", "1"],
	);
});
