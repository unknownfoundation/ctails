// The site's catalogue computes its rule and its displayed quantities.

import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	buildCatalogueOffer as catalogueOffer,
	resolveSelectedOffer,
} from "../../../../../../src/cloudforest/engine/offer.mjs";
import { card } from "../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { catalogueRow } from "../../../../../support/cloudforest/build-markup.mjs";

const DISABLED_GAME_REASON_TOO_PATTERN = /disabled|game-reason|too few/i;

const DATA_GAME_LADDER_PATTERN = /data-game="ladder"/;

readPageInputs();

it("A small Ladder deck leaves its catalogue control open", () => {
	const rule = ruleBook.games.ladder;
	const cards = Array.from({ length: 12 }, (_, index) =>
		card(`ladder-${index}`),
	);
	assert.deepEqual(resolveSelectedOffer({ rule, cards, seats: 4 }).reasons, []);
	assert.deepEqual(catalogueOffer(rule).reasons, []);
	const html = catalogueRow("ladder", ruleBook, cards);
	assert.match(html, DATA_GAME_LADDER_PATTERN);
	assert.doesNotMatch(html, DISABLED_GAME_REASON_TOO_PATTERN);
});
