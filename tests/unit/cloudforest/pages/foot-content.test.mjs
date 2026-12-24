// The rules-page foot links to the catalogue's About reading.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPageFoot } from "../../../../src/cloudforest/pages/foot-content.mjs";
import { initializePageLocales } from "../../../../src/cloudforest/pages/locales.mjs";

it("uses a catalogue link for the rules foot", () => {
	initializePageLocales();
	const html = renderPageFoot({
		templatePath: "src/shared/navigation/foot.html",
		isAboutLink: true,
		buildStamp: {},
	});
	assert.ok(html.includes('href="index.html#about"'));
});
