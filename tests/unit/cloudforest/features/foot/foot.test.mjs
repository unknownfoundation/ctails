// The live catalogue keeps About on the same page in the dialog.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderFoot } from "../../../../../src/cloudforest/features/foot/foot.mjs";
import { initializePageInputs } from "../../../../../src/cloudforest/pages/page-inputs.mjs";
import {
	ABOUT,
	siteWord,
	used,
} from "../../../../../src/cloudforest/pages/locales.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";

it("draws a dialog action in the live foot", () => {
	initializePageInputs();
	const html = renderFoot({
		isAboutLink: false,
		buildStamp: {},
		templatePath: PAGE_ASSETS.foot,
		aboutTitle: "About this page",
		scene: "",
		ABOUT,
		used,
		newTab: siteWord("common.newTab"),
		wordJoiner: () => "",
	});
	assert.ok(
		html.includes('type="button" data-opens="about" aria-haspopup="dialog"'),
	);
});
