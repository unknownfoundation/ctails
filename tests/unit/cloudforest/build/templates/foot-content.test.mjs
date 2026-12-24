// The rules-page foot links to the catalogue's About reading.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPageFoot } from "../../../../../src/cloudforest/build/templates/foot-content.mjs";
import { startPageLocales } from "../../../../../src/cloudforest/build/content/locales.mjs";

it("uses a catalogue link for the rules foot", () => {
	startPageLocales();
	const html = renderPageFoot({
		templatePath: "src/shared/navigation/foot.html",
		isAboutLink: true,
		buildStamp: {},
	});
	assert.ok(html.includes('href="index.html#about"'));
});
