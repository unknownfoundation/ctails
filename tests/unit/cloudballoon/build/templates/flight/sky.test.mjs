import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSky } from "../../../../../../src/cloudballoon/build/templates/flight/sky.mjs";

it("supplies the three cloud layers in depth order with an aerostat and a flag", () => {
	const inputs = [];
	const markup = renderSky((name, slots) => {
		inputs.push([name, slots?.layer]);
		return "<svg></svg>";
	});
	assert.deepEqual(inputs, [
		["sun", undefined],
		["layer", "layer-back"],
		["layer", "layer-middle"],
		["layer", "layer-front"],
		["aerostat", undefined],
		["cloud", undefined],
	]);
	assert.match(markup, /class="flyer motion-climb" aria-hidden="true"/);
	assert.match(markup, /class="flag-cloth"><span class="flag-number"/);
});
