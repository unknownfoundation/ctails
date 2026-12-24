// The site's catalogue computes its rule and its displayed quantities.
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCatalogueOffer as catalogueOffer,
	resolveSelectedOffer,
} from "../../../../../../src/cloudforest/engine/offer.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { card } from "../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { catalogueRow } from "../../../../../support/cloudforest/build-markup.mjs";

const DISABLED_GAME_REASON_TOO_PATTERN = /disabled|game-reason|too few/i;
const DATA_GAME_LADDER_PATTERN = /data-game="ladder"/;

startPageInputs();

it("A small Ladder deck leaves its catalogue control open", () => {
	const rule = ruleBook.games.ladder;
	const cards = Array.from({ length: 12 }, (_, index) =>
		card(`ladder-${index}`),
	);
	assert.deepEqual(resolveSelectedOffer({ rule, cards, seats: 4 }).reasons, []);
	assert.deepEqual(catalogueOffer(rule, cards).reasons, []);
	const html = catalogueRow("ladder", ruleBook, cards);
	assert.match(html, DATA_GAME_LADDER_PATTERN);
	assert.doesNotMatch(html, DISABLED_GAME_REASON_TOO_PATTERN);
});
