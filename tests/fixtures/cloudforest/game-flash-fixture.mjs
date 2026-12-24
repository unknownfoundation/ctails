// Tables, plays and helpers that the tests of game-flash share.

import assert from "node:assert/strict";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";

readPageInputs();

export const BOARD_COUNTS = [
	[1, 20],
	[2, 20],
	[3, 30],
	[4, 20],
];

export const LOW = "00";

export const MIDDLE = "01";

export const COURT = "02";

export const ACE = "03";

export const SECOND_LOW = "04";

export const LOW_POINTS = 100;

export const MIDDLE_POINTS = 200;

export const HIGH_POINTS = 300;

export const ALL_AREAS = "one";

const FIRST_DRAW = () => () => 0;

export const ANSWER_MS = 120000;

export const start = (options = {}) => {
	const play = startBoardGame(flash, {
		cards: makeDeck(options.seats === 3 ? 30 : 20),
		random: FIRST_DRAW,
		...options,
	});
	const { act, answer } = play;
	const slotFor = (id) =>
		play
			.actions("choose")
			.find(
				(action) =>
					play.table.flash.questions[
						play.table.zones.laid.indexOf(action.id)
					] === id,
			)?.id ?? id;
	play.act = (type, fields = {}, elapsed) =>
		act(
			type,
			type === "choose" && fields.id
				? { ...fields, id: slotFor(fields.id) }
				: fields,
			elapsed,
		);
	play.answer = (outcome, fields = {}) =>
		answer(outcome, fields.id ? { ...fields, id: slotFor(fields.id) } : fields);
	return play;
};

export const next = (position, outcome, id) => {
	position.answer(outcome, id ? { id } : {});
	position.act("next");
};

export const actionFor = (position, type, fields = {}) => {
	const { table } = position;
	return {
		...position
			.actions(type)
			.find((action) =>
				Object.entries(fields).every(([key, value]) => action[key] === value),
			),
		tableId: table.tableId,
		revision: table.revision,
		now: table.runningSince ?? 0,
	};
};

export const rejected = (position, action) => {
	const before = structuredClone(position.table);
	assert.deepEqual(position.engine.applyTableAction(position.table, action), {
		table: before,
		events: [],
	});
	assert.deepEqual(position.table, before);
};

export const finish = (position) => {
	const places = position.table.zones.laid.length * position.table.flash.total;
	for (let turn = 0; turn < places && position.actions("choose").length; turn++)
		next(position, "wrong");
	assert.equal(
		position.actions("choose").length,
		0,
		"the announced boards must exhaust their choices",
	);
	return position.table;
};
