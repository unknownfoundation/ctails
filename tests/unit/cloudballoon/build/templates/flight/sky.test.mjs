import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSky } from "../../../../../../src/cloudballoon/build/templates/flight/sky.mjs";

const CLASS_FLYER_MOTION_CLIMB_PATTERN =
	/class="flyer motion-climb" aria-hidden="true"/;

const CLASS_FLAG_CLOTH_SPAN_PATTERN =
	/class="flag-cloth"><span class="flag-number"/;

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
	assert.match(markup, CLASS_FLYER_MOTION_CLIMB_PATTERN);
	assert.match(markup, CLASS_FLAG_CLOTH_SPAN_PATTERN);
});
