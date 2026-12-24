// The presented table lights the forced draw after the hand is played.
import assert from "node:assert/strict";
import { it } from "node:test";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

it("Ladder points to the forced draw after a seat has played its whole hand", () => {
	const match = game({ id: "ladder", seats: 1, length: 5 });
	const picture = () =>
		tableSceneFor(
			match.table,
			match.engine.listLegalActions(match.table),
			match.events,
		);
	assert.equal(picture().deckArrow, false);
	const count = match.table.zones[`hand:${match.table.turnSeat}`].length;
	for (let i = 0; i < count; i++) {
		match.playCard();
		match.answer("wrong");
		match.choose("next");
	}
	assert.equal(match.actions("draw").length, 1);
	assert.equal(picture().deckArrow, true);
	match.choose("draw");
	assert.equal(picture().deckArrow, false);
});
