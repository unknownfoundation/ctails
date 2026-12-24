import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSun } from "../../../../../../src/cloudballoon/build/templates/flight/sun.mjs";

const M100_PATTERN = /M100\.0 250\.0L/;

const RAYS_PATTERN = /M-50\.0 100\.0L/;

const M100_EXPRESSION = /M100\.0 -50\.0L/;

it("supplies the sun drawing with twelve evenly spaced wedges in order", () => {
	const renderDrawing = (name, slots) => ({ name, ...slots });
	const rendered = renderSun(renderDrawing);
	assert.equal(rendered.name, "sun");
	assert.equal(rendered.rays.split("Z").length - 1, 12);
	assert.ok(rendered.rays.startsWith("M250.0 100.0L"));
	assert.match(rendered.rays, M100_PATTERN);
	assert.match(rendered.rays, RAYS_PATTERN);
	assert.match(rendered.rays, M100_EXPRESSION);
});
