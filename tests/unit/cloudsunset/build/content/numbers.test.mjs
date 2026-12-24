import assert from "node:assert/strict";
import test from "node:test";
import {
	formatRoundedNumber,
	formatShare,
} from "../../../../../src/cloudsunset/build/content/numbers.mjs";

test("halfway values round towards the even final digit", () => {
	assert.deepEqual(
		[0.125, 0.375, 0.625, 0.875].map((value) => formatRoundedNumber(value, 2)),
		["0.12", "0.38", "0.62", "0.88"],
	);
});

test("whole numbers still have a decimal point and shares clamp at the endpoints", () => {
	assert.deepEqual(
		[
			formatRoundedNumber(2, 2),
			formatShare(-1, 2),
			formatShare(0.375, 2),
			formatShare(2, 2),
		],
		["2.0", "0", "0.38", "1"],
	);
});
