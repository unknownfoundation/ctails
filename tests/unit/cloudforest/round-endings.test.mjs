// RULE, SCOPE, ASSERT, DETERMINISM, RUN
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { card } from "./fixtures.mjs";
import { startBoardGame } from "./board-game-position.mjs";

const OPENING_HAND_SIZE = 6;
const HEIGHT = 5;
const ANSWER_MS = 45_000;

function lastCard(position, outcome) {
	// OX.18 the deck is pressed between the verdict and the next playable hand.
	while (position.actions("draw").length) position.act("draw");
	position.act("play");
	position.act("show", {}, ANSWER_MS);
	position.act("mark", { outcome });
	position.act("next");
}

const opening = Array.from({ length: OPENING_HAND_SIZE }, (_, index) =>
	card("card-" + index, { band: index === 0 ? "ace" : "low" }),
);

describe("Ladder endings", () => {
	it("shared evidence leaves one selected question and a complete opening", () => {
		const conflicting = opening.map((record, index) =>
			index === 1 ? { ...record, rests_on: opening[0].rests_on } : record,
		);
		assert.ok(
			startBoardGame(ladder, { count: HEIGHT, seats: 1, cards: opening }).table,
		);
		const { table } = startBoardGame(ladder, {
			count: HEIGHT,
			seats: 1,
			cards: conflicting,
		});
		assert.equal(Object.keys(table.ledger.questions).length, 5);
		assert.equal(table.zones["hand:seat-0"].length, 6);
	});

	it("misses through two refills preserve the floor and the running time", () => {
		const position = startBoardGame(ladder, {
			count: HEIGHT,
			seats: 1,
			cards: opening,
		});
		for (let turn = 0; turn < OPENING_HAND_SIZE * 2; turn++)
			lastCard(position, "wrong");
		const { table } = position;
		assert.equal(table.endReason, null);
		assert.equal(table.completedTurns, 12);
		assert.equal(table.activeMs, 540_000);
		assert.equal(table.ladder.rungs["seat-0"], 0);
		assert.deepEqual(table.answerCounts["seat-0"], {
			rightAnswers: 0,
			missedAnswers: 12,
		});
	});
});
