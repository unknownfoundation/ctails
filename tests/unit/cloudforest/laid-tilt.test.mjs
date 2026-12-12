// node --test tests/unit/cloudforest/laid-tilt.test.mjs
// A card laid by hand keeps a small steady tilt fixed by the card: the same card lies the same way on every render, and a
// hand's cards do not all lie alike.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { laidTiltShare } from "../../../src/cloudforest/features/table/managers/laid-tilt.mjs";

const MOST_TILT_SHARE = 1;
const CARDS_IN_A_DECK = 60;
const FEWEST_DIFFERENT_TILTS = 12;
const cardIds = Array.from(
	{ length: CARDS_IN_A_DECK },
	(_, index) => "made-up-area:card-" + index,
);

describe("The tilt of a laid card", () => {
	it("is the same on every render of the same card", () => {
		for (const id of cardIds)
			assert.equal(laidTiltShare(id), laidTiltShare(id), id);
	});
	it("depends on the card alone, never on the order the cards are asked in", () => {
		const forward = cardIds.map(laidTiltShare);
		const backward = [...cardIds].reverse().map(laidTiltShare).reverse();
		assert.deepEqual(backward, forward);
	});
	it("is a share of the most tilt a card takes, from the one side to the other and never beyond", () => {
		assert.equal(cardIds.length, CARDS_IN_A_DECK);
		for (const id of cardIds) {
			const share = laidTiltShare(id);
			assert.ok(
				Number.isFinite(share) && Math.abs(share) <= MOST_TILT_SHARE,
				id + " lies at " + share,
			);
		}
	});
	it("differs from card to card, leaning both ways, so a hand is not laid by a ruler", () => {
		const shares = cardIds.map(laidTiltShare);
		assert.ok(
			new Set(shares).size >= FEWEST_DIFFERENT_TILTS,
			"only " + new Set(shares).size + " different tilts in a deck",
		);
		assert.ok(
			shares.some((share) => share < 0) && shares.some((share) => share > 0),
			"every card leans the same way",
		);
	});
});
