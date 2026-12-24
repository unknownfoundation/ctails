// The About renderer shows the site's credited card artwork with a readable link.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAbout } from "../../../../../src/cloudforest/features/about/about-view.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	aboutWords,
	renderWord,
	readSiteWord,
} from "../../../../../src/cloudforest/build/content/locales.mjs";
import { aboutCredits } from "../../../../../src/cloudforest/build/content/content.mjs";
import { renderDrawingUse } from "../../../../../src/cloudforest/build/content/drawings.mjs";

it("marks the card artists and gives their credit an outward link", () => {
	startPageInputs();
	const html = renderAbout({
		aboutWords,
		aboutCredits,
		readSiteWord: readSiteWord,
		renderWord,
		use: renderDrawingUse,
	});
	assert.ok(html.includes('data-label="about.credits.cardIcons"'));
	assert.ok(html.includes('href="https://game-icons.net/" target="_blank"'));
});
