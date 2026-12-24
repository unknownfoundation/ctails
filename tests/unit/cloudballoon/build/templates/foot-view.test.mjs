import assert from "node:assert/strict";
import { it } from "node:test";
import { renderBalloonFoot } from "../../../../../src/cloudballoon/build/templates/foot-view.mjs";

it("passes the build stamp and About trigger to the family foot and places the localized joiner", () => {
	const scene = "<svg></svg>";
	const buildStamp = { buildVersion: "1.0.0" };
	const about = {};
	let input;
	assert.equal(
		renderBalloonFoot({
			buildStamp,
			presentation: { markup: "foot.html", linkPresentations: [] },
			siteFoot(options) {
				input = options;
				return "<footer>&#8288;</footer>";
			},
			scene,
			aboutWords: about,
			renderLabelledWord: (key) => key,
			formatWord: () => "New tab",
			used: new Set(),
		}),
		"<footer>link.wordJoiner</footer>",
	);
	assert.equal(input.buildVersion, "1.0.0");
	assert.equal(input.aboutWords, about);
	assert.equal(input.scene, scene);
	assert.equal(input.aboutClass, " about-open");
	assert.equal(input.aboutAttributes, ' aria-haspopup="dialog" disabled');
});
