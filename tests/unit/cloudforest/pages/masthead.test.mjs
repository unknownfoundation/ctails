// The small masthead on a rules page returns to the site's catalogue.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderHomeMasthead } from "../../../../src/cloudforest/pages/masthead.mjs";
import { initializePageLocales } from "../../../../src/cloudforest/pages/locales.mjs";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";

it("retains the home anchor and the inline Forest emblem", () => {
	initializePageLocales();
	const html = renderHomeMasthead(PAGE_ASSETS.logos);
	assert.ok(html.includes('href="index.html"'));
	assert.ok(html.includes("<svg"));
});
