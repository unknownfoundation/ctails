// The table engine played through accepted actions.
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import assert from "node:assert/strict";
import {
	openSeededTable,
	seededCards,
} from "../../fixtures/cloudforest/seeded-table-opening.mjs";
import { it } from "node:test";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { makeSeats } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { startBoardGame } from "../../fixtures/cloudforest/board-game-position.mjs";

import { flashPosition } from "../../fixtures/cloudforest/table-engine-fixture.mjs";

const INVALID_QUESTION_MODE_SEATS_PATTERN = /Invalid question mode or seats/;
const CANNOT_OPEN_PATTERN = /Cannot open/;
const MUST_OWN_TABLE_PATTERN = /must own its table/;

it("refuses retired actions and legacy checkpoints at the engine boundary", () => {
	const position = flashPosition();
	for (const [covers, action] of [
		[[], { type: "leave" }],
		[["leave"], { type: "close-leave" }],
		[["leave"], { type: "abandon", destination: "choose" }],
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
	assert.equal(
		position.engine.isCheckpointValid({ ...position.table, covers: ["leave"] }),
		false,
	);
});

it("admits an open from its game only with a valid owner, slot, mode and assigned seats", () => {
	const seat = "seat-0",
		slot = "flash-0-0";
	let pending;
	const game = {
		...flash,
		listLegalActions: () => [{ type: "choose", id: slot, seat }],
		applyTableAction: (table, _, play) => pending(table, play),
	};
	const position = flashPosition({ way: "aloud", game });
	const previous = position.table;
	const request = {
		type: "choose",
		seat,
		id: slot,
		tableId: previous.tableId,
		revision: previous.revision,
		now: 0,
	};
	const open = (play, fields = {}) =>
		play.applyQuestionOpening(fields.id ?? slot, fields.seats ?? [seat], {
			zone: "laid",
			questionId: "03",
			...fields.options,
		});
	for (const fields of [
		{ seats: [] },
		{ seats: [seat, seat] },
		{ seats: ["not-seated"] },
		{ options: { mode: "unknown" } },
	]) {
		pending = (_, play) => open(play, fields);
		assert.throws(
			() => position.engine.applyTableAction(previous, request),
			new RegExp(INVALID_QUESTION_MODE_SEATS_PATTERN),
		);
	}
	for (const [description, adjust, fields] of [
		["place not in its zone", () => undefined, { id: "unlaid" }],
		[
			"already bound slot",
			(table) => {
				table.flash.slots[slot] = "03";
			},
			{},
		],
		[
			"another open question",
			(table) => {
				table.question = { id: "01" };
			},
			{},
		],
	]) {
		pending = (table, play) => {
			adjust(table);
			open(play, fields);
		};
		assert.throws(
			() => position.engine.applyTableAction(previous, request),
			new RegExp(CANNOT_OPEN_PATTERN),
			description,
		);
	}
	pending = (_, play) => open(play);
	assert.equal(
		position.engine.applyTableAction(previous, request).table.question.id,
		"03",
	);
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

it("advances only a candidate table owned by its engine", () => {
	const { engine } = flashPosition({ way: "aloud" });
	const draft = {
		game: "flash",
		seats: makeSeats(2),
		way: "aloud",
		answerSeconds: 120,
	};
	const inputs = { seed: 7, tableId: "candidate", now: 0 };
	const candidate = engine.startCandidate(draft, inputs).table;
	const other = engine.start(draft, inputs).table;
	const action = {
		...engine
			.listLegalActions(candidate)
			.find((move) => move.type === "choose"),
		tableId: "candidate",
		revision: 0,
		now: 0,
	};
	assert.throws(
		() => engine.advanceCandidate(other, action),
		new RegExp(MUST_OWN_TABLE_PATTERN),
	);
	assert.doesNotThrow(() =>
		assert.equal(engine.advanceCandidate(candidate, action).table.revision, 1),
	);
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
