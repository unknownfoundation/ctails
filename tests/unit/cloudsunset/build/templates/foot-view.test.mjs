import assert from "node:assert/strict";
import test from "node:test";
import { renderFoot } from "../../../../../src/cloudsunset/build/templates/foot-view.mjs";

test("wraps the supplied sleeping heron and mark in the family foot model", () => {
	const model = renderFoot({ buildVersion: "1.2.3" }, "family-foot", {
		siteFoot: (options) => options,
		drawing: (name) => '<svg id="' + name + '"></svg>',
		about: {},
		used: new Set(),
		readRawWord: (key) => key,
		renderLeavingMark: () => "new-tab-mark",
	});
	assert.deepEqual(
		[model.templatePath, model.buildVersion, model.mark, model.aboutAttributes],
		[
			"family-foot",
			"1.2.3",
			"new-tab-mark",
			' aria-haspopup="dialog" aria-controls="about"',
		],
	);
	assert.match(model.scene, /<svg id="heron-asleep">/);
});
