import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPartingClouds } from "../../../../../../src/cloudballoon/build/templates/flight/parting-clouds.mjs";

const CLASS_PARTING_DESKTOP_ARIA_PATTERN =
	/class="parting parting-desktop" aria-hidden="true"/;

it("draws the mirrored phone cloud first and the taller desktop cloud last", () => {
	const inputs = [];
	const markup = renderPartingClouds((name, attributes) => {
		inputs.push([name, attributes.class]);
		return "<svg></svg>";
	});
	assert.deepEqual(inputs, [
		["cloud-mirrored", "parting-cloud parting-cloud-left"],
		["cloud", "parting-cloud parting-cloud-right"],
		["cloud", "desktop-parting-cloud desktop-parting-cloud-low"],
		["cloud", "desktop-parting-cloud desktop-parting-cloud-tall"],
	]);
	assert.match(markup, CLASS_PARTING_DESKTOP_ARIA_PATTERN);
});
