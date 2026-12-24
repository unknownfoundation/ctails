import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFoot } from "../../../../../src/cloudsoup/build/templates/foot-view.mjs";

it("passes the pictured footer and native About control settings to the family renderer", () => {
	let supplied;
	const words = { foot: {} };
	const presentation = { markup: "family-footer", linkPresentations: [] };
	assert.equal(
		renderFoot({
			pagePath: "cloudsoup/index.html",
			buildStamp: { buildVersion: "1.1.0" },
			presentation,
			markup: {
				renderSiteFoot: (inputs) => {
					supplied = inputs;
					return "made footer";
				},
				renderFootScene: (image) => `Scene ${image}`,
				aboutWords: words,
				readRawWord: () => "opens a new tab",
				usedWordKeys: new Set(),
				renderLeavingMark: () => "mark",
				renderDrawing: (name) => `Drawing ${name}`,
			},
		}),
		"made footer",
	);
	assert.equal(supplied.aboutWords, words);
	assert.equal(supplied.presentation, presentation);
	assert.equal(supplied.scene, "Scene Drawing foot-scene");
	assert.equal(
		supplied.aboutAttributes,
		' hidden aria-haspopup="dialog" aria-controls="about"',
	);
});
