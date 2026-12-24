// The rule reading gets a complete specimen row for its particular game.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { readRulesMarkup } from "../../../../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { buildIndexedCardPlace } from "../../../../../../src/cloudforest/engine/card-places.mjs";
import { renderGameCards } from "../../../../../../src/cloudforest/features/rules/views/game-cards.mjs";
import { findLadderWeight } from "../../../../../../src/cloudforest/features/table/engine/games/game-ladder.mjs";

it("includes a Joker specimen in the Last card rank examples", () => {
	readPageInputs();
	const html = renderGameCards("last-card", ruleBook, readRulesMarkup());
	assert.ok(html.includes('data-kind="joker"'));
});

it("reads the configured difficulty of a number card in the rules and engine", () => {
	readPageInputs();
	const markup = readRulesMarkup();
	const deck = {
		...markup.deck,
		difficultyByKind: { ...markup.deck.difficultyByKind, number: "hard" },
	};
	for (const game of ["collect", "flash"]) {
		const html = renderGameCards(game, ruleBook, { ...markup, deck });
		const rows = html.split('class="card-row"');
		assert.ok(rows[1].includes('data-label="deck.hard"'), game);
	}
	const place = buildIndexedCardPlace({ rank: "2", suit: "cone" }, 0, deck);
	assert.equal(place.type, "hard");
	assert.equal(
		findLadderWeight(place, ruleBook.games.ladder),
		ruleBook.games.ladder.aceWeight,
	);
});
