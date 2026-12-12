// Ladder's setup offers every configured height for a selected area.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import {
	findDefaultOfferCount as defaultOfferCount,
	isOfferReady,
	selectedOffer,
} from "../../../src/cloudforest/engine/offer.mjs";
import { card } from "./fixtures.mjs";

initializePageInputs();

it("CS.06 Ladder offers every height at four seats with a single question", () => {
	const rule = ruleBook.games.ladder;
	const selection = { rule, cards: [card("single")], seats: 4 };
	const offer = selectedOffer({ ...selection, areas: ["one"] });
	assert.deepEqual(offer.counts, [5, 10, 15]);
	assert.deepEqual(offer.reasons, []);
	assert.equal(defaultOfferCount(rule, offer), 10);
	assert.equal(isOfferReady(rule, offer), true);
	const empty = selectedOffer({ ...selection, areas: [] });
	assert.deepEqual(empty.reasons, [{ code: "empty-selection" }]);
	assert.equal(isOfferReady(rule, empty), false);
});
