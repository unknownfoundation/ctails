import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFoot } from "../../../../../src/cloudsoup/features/foot/foot-view.mjs";

it("passes the pictured footer and native About control settings to the family renderer", () => {
	let supplied;
	const words = { foot: {} };
	const template = "family-footer";
	assert.equal(
		renderFoot("cloudsoup/index.html", { buildVersion: "1.1.0" }, template, {
			renderSiteFoot: (inputs) => {
				supplied = inputs;
				return "made footer";
			},
			renderFootScene: (image) => "Scene " + image,
			ABOUT_WORDS: words,
			readRawWord: () => "opens a new tab",
			usedWordKeys: new Set(),
			renderLeavingMark: () => "mark",
			drawing: (name) => "Drawing " + name,
		}),
		"made footer",
	);
	assert.equal(supplied.ABOUT, words);
	assert.equal(supplied.templatePath, template);
	assert.equal(supplied.scene, "Scene Drawing foot-scene");
	assert.equal(
		supplied.aboutAttributes,
		' hidden aria-haspopup="dialog" aria-controls="about"',
	);
});
