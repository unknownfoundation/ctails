// The small masthead on a rules page returns to the site's catalogue.
import assert from "node:assert/strict";
import { it } from "node:test";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { readPageLocales } from "../../../../../src/cloudforest/build/content/locales.mjs";
import { renderHomeMasthead } from "../../../../../src/cloudforest/build/templates/masthead.mjs";

it("retains the home anchor and the inline Forest emblem", () => {
	readPageLocales();
	const html = renderHomeMasthead(PAGE_ASSETS.logos);
	assert.ok(html.includes('href="index.html"'));
	assert.ok(html.includes("<svg"));
});
