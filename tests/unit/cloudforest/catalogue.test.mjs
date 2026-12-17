// The site's catalogue computes its rule and its displayed quantities.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCatalogueOffer as catalogueOffer,
	selectedOffer,
} from "../../../src/cloudforest/engine/offer.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { card } from "./fixtures.mjs";

initializePageInputs();

it("A small Ladder deck leaves its catalogue control open", async () => {
	const { renderGameCatalogueRow: gameCatalogueRow } = await import(
		"../../../src/cloudforest/features/setup/views/game-choice.mjs"
	);
	const rule = ruleBook.games.ladder;
	const cards = Array.from({ length: 12 }, (_, index) =>
		card("ladder-" + index),
	);
	assert.deepEqual(selectedOffer({ rule, cards, seats: 4 }).reasons, []);
	assert.deepEqual(catalogueOffer(rule, cards).reasons, []);
	const html = gameCatalogueRow("ladder", ruleBook, cards);
	assert.match(html, /data-game="ladder"/);
	assert.doesNotMatch(html, /disabled|g-reason|too few/i);
});
