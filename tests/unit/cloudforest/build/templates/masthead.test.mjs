// The small masthead on a rules page returns to the site's catalogue.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderHomeMasthead } from "../../../../../src/cloudforest/build/templates/masthead.mjs";
import { startPageLocales } from "../../../../../src/cloudforest/build/content/locales.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";

it("retains the home anchor and the inline Forest emblem", () => {
	startPageLocales();
	const html = renderHomeMasthead(PAGE_ASSETS.logos);
	assert.ok(html.includes('href="index.html"'));
	assert.ok(html.includes("<svg"));
});
