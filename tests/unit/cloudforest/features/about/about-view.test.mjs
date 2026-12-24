// The About renderer shows the site's credited card artwork with a readable link.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAbout } from "../../../../../src/cloudforest/features/about/about-view.mjs";
import { initializePageInputs } from "../../../../../src/cloudforest/pages/page-inputs.mjs";
import {
	ABOUT,
	T,
	siteWord,
} from "../../../../../src/cloudforest/pages/locales.mjs";
import { aboutCredits } from "../../../../../src/cloudforest/pages/content.mjs";
import { use } from "../../../../../src/cloudforest/pages/drawings.mjs";

it("marks the card artists and gives their credit an outward link", () => {
	initializePageInputs();
	const html = renderAbout({ ABOUT, aboutCredits, siteWord, T, use });
	assert.ok(html.includes('data-label="about.credits.cardIcons"'));
	assert.ok(html.includes('href="https://game-icons.net/" target="_blank"'));
});
