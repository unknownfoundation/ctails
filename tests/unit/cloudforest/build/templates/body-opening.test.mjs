// The first keyboard stop arrives before the linked family navigation.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderBodyOpening } from "../../../../../src/cloudforest/build/templates/body-opening.mjs";
import { startPageLocales } from "../../../../../src/cloudforest/build/content/locales.mjs";

it("places the main landmark link before the family bar", () => {
	startPageLocales();
	const html = renderBodyOpening(
		"page-deck",
		"common.skip",
		"src/shared/navigation/site-bar.html",
	);
	const skip = html.indexOf('href="#main"');
	assert.ok(skip >= 0);
	assert.ok(html.indexOf("<header", skip) > skip);
});
