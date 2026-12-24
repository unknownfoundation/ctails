// Ladder rules driven through accepted actions.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	makeDeck,
	offerFor,
} from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	start,
	play,
} from "../../../fixtures/cloudforest/game-ladder-fixture.mjs";

startPageInputs();

it("a suited ace binds a lower question when the selected areas have no ace question", () => {
	const cards = makeDeck(32)
		.filter((c) => c.band !== "ace")
		.map((c, i) => ({ ...c, area: i % 2 ? "two" : "one" }));
	const areas = ["one", "two"];
	const position = start({ cards, areas });
	assert.deepEqual(
		offerFor({ game: ladder, cards, seats: 1, areas }).reasons,
		[],
	);
	play({ position, kind: "ace", verdict: "right", next: false });
	assert.equal(
		position.table.cardPlaces[position.table.question.placeId].kind,
		"ace",
	);
	assert.notEqual(
		position.table.ledger.questions[position.table.question.id].band,
		"ace",
	);
	assert.ok(
		areas.includes(
			position.table.ledger.questions[position.table.question.id].area,
		),
	);
});
