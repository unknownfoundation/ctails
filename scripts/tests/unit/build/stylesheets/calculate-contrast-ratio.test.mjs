// The palette check needs the same contrast regardless of colour order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateContrastRatio } from "../../../../build/stylesheets/calculate-contrast-ratio.mjs";

it("black and white give a contrast of 21 in either order", () => {
	assert.equal(calculateContrastRatio("#000", "#ffffff"), 21);
	assert.equal(calculateContrastRatio("#ffffff", "#000"), 21);
});

it("the same colour has a contrast of one in short and long hex", () => {
	assert.equal(calculateContrastRatio("#a3f", "#aa33ff"), 1);
});

it("accepts short and long hexadecimal colours without a hash prefix", () => {
	assert.equal(calculateContrastRatio("000", "ffffff"), 21);
});
