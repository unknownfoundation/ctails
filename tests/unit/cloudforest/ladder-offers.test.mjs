// Every configured height is playable on a single-question Ladder.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { selectedOffer } from "../../../src/cloudforest/engine/offer.mjs";
import { startBoardGame } from "./board-game-position.mjs";
import { card } from "./fixtures.mjs";

initializePageInputs();

it("CS.06 a one-question area keeps every configured Ladder height", () => {
	const rule = ruleBook.games.ladder;
	const heights = [5, 10, 15];
	const cards = [card("one")];
	const offer = selectedOffer({
		rule,
		cards,
		areas: ["one"],
		seats: 4,
		answerSeconds: 120,
	});
	assert.deepEqual(offer.counts, heights);
	for (const count of heights)
		assert.ok(startBoardGame(ladder, { cards, seats: 4, count }).table);
});
