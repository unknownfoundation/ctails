import assert from "node:assert/strict";
import test from "node:test";
import { renderFoot } from "../../../../../src/cloudsunset/build/templates/foot-view.mjs";

const SVG_ID_HERON_ASLEEP_PATTERN = /<svg id="heron-asleep">/;

test("wraps the supplied sleeping heron and mark in the family foot model", () => {
	const presentation = { markup: "family-foot", linkPresentations: [] };
	const model = renderFoot({ buildVersion: "1.2.3" }, presentation, {
		siteFoot: (options) => options,
		renderDrawing: (name) => `<svg id="${name}"></svg>`,
		about: {},
		used: new Set(),
		readRawWord: (key) => key,
		renderLeavingMark: () => "new-tab-mark",
	});
	assert.deepEqual(
		[model.presentation, model.buildVersion, model.mark, model.aboutAttributes],
		[
			presentation,
			"1.2.3",
			"new-tab-mark",
			' aria-haspopup="dialog" aria-controls="about"',
		],
	);
	assert.match(model.scene, SVG_ID_HERON_ASLEEP_PATTERN);
});
