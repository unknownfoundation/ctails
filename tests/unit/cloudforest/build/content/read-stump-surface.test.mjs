import assert from "node:assert/strict";
import { it } from "node:test";
import { readStumpSurface } from "../../../../../src/cloudforest/build/content/read-stump-surface.mjs";

const STUMP_SVG_MISSING_BARK_PATTERN = /stump\.svg: missing stump-bark ellipse/;

const STUMP_SVG_INVALID_VIEW_BOX_PATTERN =
	/stump\.svg: invalid viewBox or stump-bark ellipse/;

it("normalizes the marked ellipse against the drawing's offset viewBox", () => {
	const drawing =
		'<svg viewBox="1,2,12,8"><ellipse class="shadow" cx="4" cy="4" rx="1" ry="1"/><ellipse class="pale stump-bark" cx="7" cy="6" rx="4" ry="3"/></svg>';
	assert.deepEqual(
		readStumpSurface(() => drawing),
		{
			centreX: 0.5,
			centreY: 0.5,
			radiusX: 0.333333,
			radiusY: 0.375,
		},
	);
});

it("refuses a commented ellipse and an ellipse with no radius", () => {
	for (const [ellipse, reason] of [
		[
			'<!--<ellipse class="stump-bark" cx="7" cy="6" rx="4" ry="3"/>-->',
			new RegExp(STUMP_SVG_MISSING_BARK_PATTERN),
		],
		[
			'<ellipse class="stump-bark" cx="7" cy="6" rx="4"/>',
			new RegExp(STUMP_SVG_INVALID_VIEW_BOX_PATTERN),
		],
	]) {
		const drawing = `<svg viewBox="1 2 12 8">${ellipse}</svg>`;
		assert.throws(() => readStumpSurface(() => drawing), reason);
	}
});
