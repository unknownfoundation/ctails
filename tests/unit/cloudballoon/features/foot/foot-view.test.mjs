import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFoot } from "../../../../../src/cloudballoon/features/foot/foot-view.mjs";

it("passes the build stamp and About trigger to the family foot and places the localized joiner", () => {
	const scene = "<svg></svg>";
	const buildStamp = { buildVersion: "1.0.0" };
	const about = {};
	let input;
	assert.equal(
		renderFoot({
			buildStamp,
			templatePath: "foot.html",
			siteFoot(options) {
				input = options;
				return "<footer>&#8288;</footer>";
			},
			scene,
			ABOUT: about,
			L: (key) => key,
			say: () => "New tab",
			used: new Set(),
		}),
		"<footer>link.wordJoiner</footer>",
	);
	assert.equal(input.buildVersion, "1.0.0");
	assert.equal(input.ABOUT, about);
	assert.equal(input.scene, scene);
	assert.equal(input.aboutClass, " about-open");
	assert.equal(input.aboutAttributes, ' aria-haspopup="dialog" disabled');
});
