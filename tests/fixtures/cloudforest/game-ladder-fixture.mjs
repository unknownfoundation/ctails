// Tables, plays and helpers that the tests of game-ladder share.

import assert from "node:assert/strict";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { applyQuestionBinding } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { startBoardGame } from "./board-game-position.mjs";

readPageInputs();

export const HEIGHTS = [5, 10, 15];

export const OPENING_HAND_SIZE = 6;

export const ANSWER_TIME = 120_000;

export const BASE = 0;

export const SEAT = "seat-0";

const MIXED_HAND_SEED = 45;

export const TOP = 5;

export const WEIGHTS = { number: 1, jack: 2, queen: 2, king: 2, ace: 3 };

export const start = (options) =>
	startBoardGame(ladder, {
		count: 10,
		seats: 1,
		random: () => () => 0.999,
		...options,
	});

export const mixed = (options) =>
	start({ seed: MIXED_HAND_SEED, random: buildSeededRandom, ...options });

export const hand = (table, seat = table.turnSeat) =>
	table.zones[`hand:${seat}`];

export const choice = (position, kind) => {
	return position
		.actions("play")
		.find(({ id }) => position.table.cardPlaces?.[id]?.kind === kind)?.id;
};

export const play = ({ position, kind, verdict = "right", next = true }) => {
	if (!choice(position, kind)) {
		const table = position.table,
			held = hand(table);
		const slot = table.zones.deck.findIndex(
			(targetId) => table.cardPlaces[targetId].kind === kind,
		);
		assert.ok(slot >= 0 && held.length, `scripted hand can receive a ${kind}`);
		const [replacement] = table.zones.deck.splice(slot, 1, held[0]);
		delete table.cardQuestions[held[0]];
		held[0] = replacement;
		applyQuestionBinding(table, replacement, () => 0);
	}
	const id = choice(position, kind);
	assert.ok(id, `expected a ready ${kind}`);
	if (verdict === "late") {
		position.act("play", { id });
		position.act("clock", {}, ANSWER_TIME);
	} else position.answer(verdict, { id });
	if (next) position.act("next");
};

export const action = (position, table, type) => {
	const move = position.engine
		.listLegalActions(table)
		.find((event) => event.type === type);
	assert.ok(move, `expected ${type}`);
	return position.engine.applyTableAction(table, {
		...move,
		tableId: table.tableId,
		revision: table.revision,
		now: table.runningSince ?? 0,
	});
};
