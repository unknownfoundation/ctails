// Flash checkpoints preserve the selected question, points and board identity.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { makeDeck } from "../../../../../../fixtures/cloudforest/board-game-position.mjs";
import {
	ACE,
	ANSWER_MS,
	LOW_POINTS,
	start,
} from "../../../../../../fixtures/cloudforest/game-flash-fixture.mjs";

readPageInputs();

it("asks the printed kind and preserves the binding and points through a checkpoint", async () => {
	const cards = makeDeck(20);
	cards[8].kind = "when";
	cards[12].kind = "when";
	const position = start({ cards });
	const slot = "flash-0-11";
	position.act("choose", { id: slot });
	assert.equal(position.table.question.id, "08");
	assert.equal(position.table.flash.questions[11], "12");
	const open = await position.loadPlayCheckpoint();
	assert.equal(open.table?.question.id, "08");
	assert.deepEqual(open.table?.flash.slots, { [slot]: "08" });
	position.act("show");
	position.act("mark", { outcome: "right" });
	assert.equal(position.table.results[0].delta, LOW_POINTS);
	assert.equal(
		(await position.loadPlayCheckpoint()).table?.results[0].delta,
		LOW_POINTS,
	);
	position.act("next");
	position.act("choose", { id: "flash-0-7" });
	assert.equal(position.table.question.id, "12");
});

it("restores an unanswered question and keeps its answer clock paused", async () => {
	const position = start({ seats: 1 });
	position.act("choose", { id: ACE });
	const saved = position.table;
	assert.equal(saved.question.revealed, false);
	assert.equal(saved.question.judged, false);
	assert.equal(saved.answerLeftMs, ANSWER_MS);
	assert.deepEqual((await position.loadPlayCheckpoint()).table, {
		...saved,
		covers: ["pause"],
		runningSince: null,
	});
});

it("restores the judged score in the accepted checkpoint", async () => {
	const position = start({ seats: 1 });
	position.answer("right", { id: ACE });
	const saved = position.table;
	assert.equal(saved.length, undefined);
	assert.deepEqual((await position.loadPlayCheckpoint()).table, {
		...saved,
		covers: ["pause"],
		runningSince: null,
	});
});
