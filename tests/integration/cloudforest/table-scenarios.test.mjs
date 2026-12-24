// The table engine played through accepted actions.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { startBoardGame } from "../../fixtures/cloudforest/board-game-position.mjs";
import {
	openSeededTable,
	seededCards,
} from "../../fixtures/cloudforest/seeded-table-opening.mjs";

import { flashPosition } from "../../fixtures/cloudforest/table-engine-fixture.mjs";

it("refuses retired actions at the engine boundary", () => {
	const position = flashPosition();
	for (const [covers, action] of [
		[[], { type: "leave" }],
		[["pause"], { type: "close-leave" }],
		[["pause"], { type: "abandon", destination: "replay" }],
	]) {
		const previous = {
			...position.table,
			covers,
			runningSince: covers.length ? null : 0,
		};
		const move = {
			...action,
			tableId: previous.tableId,
			revision: previous.revision,
			now: 0,
		};
		assert.deepEqual(position.engine.applyTableAction(previous, move), {
			table: previous,
			events: [],
		});
	}
	position.act("pause");
	assert.equal(position.engine.isCheckpointValid(position.table), true);
});

it("plays a Last card place with one compatible question and records that exact attempt", () => {
	const { engine, table } = openSeededTable(lastCardGame, 14);
	const play = engine
		.listLegalActions(table)
		.find((action) => action.type === "play");
	assert.ok(play);
	const source = table.ledger.questions[table.cardQuestions[play.id]];
	assert.ok(source);
	assert.doesNotThrow(() => {
		const opened = engine.applyTableAction(table, {
			...play,
			tableId: table.tableId,
			revision: table.revision,
			now: 0,
		}).table;
		assert.equal(opened.question.id, source.id);
		assert.equal(opened.question.placeId, play.id);
		assert.ok(opened.question.choices.includes("answer"));
		assert.equal(opened.question.choices.length, 3);
		assert.deepEqual(opened.ledger.attempts, [
			{
				questionId: source.id,
				placeId: play.id,
				seat: play.seat,
				choices: opened.question.choices,
				outcome: null,
			},
		]);
	});
});

it("counts a missed Last card turn once when the last owed card is taken", () => {
	const position = startBoardGame(lastCardGame, {
		cards: seededCards,
		way: "aloud",
	});
	position.act("play");
	position.act("show");
	position.act("mark", { outcome: "wrong" });
	assert.equal(position.table.completedTurns, 0);
	position.act("next");
	while (position.table.askedThisTurn && position.actions("draw").length) {
		assert.equal(position.table.completedTurns, 0);
		position.act("draw");
	}
	assert.equal(position.table.completedTurns, 1);
});

it("restores a played Ladder position and a non-Ladder position through their own checkpoint rules", () => {
	const climbing = openSeededTable(ladder, 42);
	const choose = climbing.engine
		.listLegalActions(climbing.table)
		.find((action) => action.type === "play");
	const { table } = climbing.engine.applyTableAction(climbing.table, {
		...choose,
		tableId: climbing.table.tableId,
		revision: 0,
		now: 0,
	});
	assert.doesNotThrow(() =>
		assert.equal(climbing.engine.isCheckpointValid(table), true),
	);
	const openingFlash = flashPosition({ way: "aloud" });
	assert.equal(openingFlash.engine.isCheckpointValid(openingFlash.table), true);
});
