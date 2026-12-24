// The rule reading gets a complete specimen row for its particular game.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderGameCards } from "../../../../../../src/cloudforest/features/rules/views/game-cards.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readRulesMarkup } from "../../../../../../src/cloudforest/build/templates/markup-inputs.mjs";

it("includes a Joker specimen in the Last card rank examples", () => {
	startPageInputs();
	const html = renderGameCards("last-card", ruleBook, readRulesMarkup());
	assert.ok(html.includes('data-kind="joker"'));
});
