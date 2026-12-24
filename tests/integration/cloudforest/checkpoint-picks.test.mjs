// The choices of the question window as the table's view draws them: the mark of each by the number of right answers, the
// count to pick, and the choices left when the picks are made.
import assert from "node:assert/strict";
import { it } from "node:test";

import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	startBoardGame,
	makeDeck,
} from "../../support/cloudforest/board-game-position.mjs";

const PICK_DECK_SIZE = 80;
const LADDER_HEIGHT = 5;

it("AF.01 a restored full question keeps the same removable picks", async () => {
	const cards = makeDeck(PICK_DECK_SIZE).map((record) => ({
		...record,
		right: ["first", "second"],
		choiceVersion: 2,
	}));
	const position = startBoardGame(ladder, {
		cards,
		count: LADDER_HEIGHT,
		way: "pick",
	});
	position.act("play");
	position.act("pick", { choice: "second" });
	position.act("pick", { choice: "first" });
	const { table: paused } = await position.loadPlayCheckpoint();
	assert.deepEqual(paused.covers, ["pause"]);
	const { table: resumed } = position.engine.applyTableAction(paused, {
		type: "resume",
		tableId: paused.tableId,
		revision: paused.revision,
		now: 0,
	});
	assert.deepEqual(resumed.question.picks, ["second", "first"]);
	assert.deepEqual(
		position.engine
			.listLegalActions(resumed)
			.filter((action) => action.type === "pick")
			.map((action) => action.choice),
		resumed.question.choices.filter(
			(choice) => choice === "first" || choice === "second",
		),
	);
});
