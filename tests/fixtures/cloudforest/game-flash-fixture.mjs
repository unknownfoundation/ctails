// Tables, plays and helpers that the tests of game-flash share.
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";

startPageInputs();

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

export function start(options = {}) {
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
}

export function next(position, outcome, id) {
	position.answer(outcome, id ? { id } : {});
	position.act("next");
}

export function actionFor(position, type, fields = {}) {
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
}

export function rejected(position, action) {
	const before = structuredClone(position.table);
	assert.deepEqual(position.engine.applyTableAction(position.table, action), {
		table: before,
		events: [],
	});
	assert.deepEqual(position.table, before);
}

export function finish(position) {
	const places = position.table.zones.laid.length * position.table.flash.total;
	for (let turn = 0; turn < places && position.actions("choose").length; turn++)
		next(position, "wrong");
	assert.equal(
		position.actions("choose").length,
		0,
		"the announced boards must exhaust their choices",
	);
	return position.table;
}

export const malformedBoards = {
	"a report on a live board": (table) => {
		table.report = { reason: "board-empty" };
	},
	"a live card in stock": (table) => {
		table.stock.push(table.zones.laid[0]);
	},
	"too few places": (table) => {
		table.zones.laid.pop();
	},
	"an extra zone": (table) => {
		table.zones.unused = [];
	},
	"a duplicated place": (table) => {
		table.zones.laid[0] = table.zones.laid[1];
	},
	"a recorded question before its turn": (table) => {
		table.asked.push(table.zones.laid[0]);
	},
	"an extra result": (table) => {
		table.results.push({
			id: table.zones.laid[0],
			seat: table.turnSeat,
			outcome: "wrong",
			delta: 0,
		});
	},
	"a question in the choose phase": (table) => {
		table.phase = "question";
	},
	"the wrong clockwise seat": (table) => {
		table.turnSeat = table.seats[1].id;
	},
	"a question linked to a different slot": (table) => {
		table.flash.slots[table.zones.laid[0]] =
			table.flash.slots[table.zones.laid[1]];
	},
	"a forged board count": (table) => {
		table.flash.total = 2;
	},
};
