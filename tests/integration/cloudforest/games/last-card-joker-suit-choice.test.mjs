// Last card rules driven through accepted actions.
import assert from "node:assert/strict";
import { it } from "node:test";
import { lastCardTable as fixture } from "../../../fixtures/cloudforest/sheet-table.mjs";
import {
	suits,
	cone,
	leaf,
	joker,
} from "../../../fixtures/cloudforest/game-last-card-fixture.mjs";

it("the actor chooses the suit after a right joker and keeps control until choosing", () => {
	const game = fixture();
	const [seat, next] = game.arrange({ hands: [[joker, leaf], [leaf]] });
	game.press("play");
	assert.deepEqual(game.actions("nameSuit"), []);
	game.judge("right");
	game.press("next");
	assert.deepEqual(
		game.actions("nameSuit").map((action) => [action.seat, action.suit]),
		suits.map((suit) => [seat, suit]),
	);
	game.press("nameSuit", { suit: "leaf" });
	assert.equal(game.table.lastCard.followSuit, "leaf");
	assert.equal(game.table.turnSeat, next);
});

it("the followed card and suit survive a missed special verdict", () => {
	const game = fixture();
	game.arrange({
		hands: [[["king", "leaf"], cone], [leaf]],
		stock: [cone],
		follow: "leaf",
	});
	const followed = game.table.lastCard.followCard;
	assert.ok(game.table.zones.pile.includes(followed));
	assert.equal(game.table.lastCard.followSuit, "leaf");
	game.press("play");
	game.judge("wrong");
	assert.equal(game.table.lastCard.followSuit, "leaf");
});
