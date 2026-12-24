// The rules-page foot links to the catalogue's About reading.

import assert from "node:assert/strict";
import { it } from "node:test";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { readPageLocales } from "../../../../../src/cloudforest/build/content/locales.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { renderPageFoot } from "../../../../../src/cloudforest/build/templates/foot-content.mjs";

it("uses a catalogue link for the rules foot", () => {
	readPageLocales();
	const html = renderPageFoot({
		templatePath: "src/shared/navigation/foot.html",
		isAboutLink: true,
		buildStamp: {},
	});
	assert.ok(html.includes('href="index.html#about"'));
});

it("draws a dialog action in the live foot", () => {
	readPageInputs();
	const html = renderPageFoot({
		isAboutLink: false,
		buildStamp: {},
		templatePath: PAGE_ASSETS.foot,
	});
	assert.ok(
		html.includes('type="button" data-opens="about" aria-haspopup="dialog"'),
	);
});
