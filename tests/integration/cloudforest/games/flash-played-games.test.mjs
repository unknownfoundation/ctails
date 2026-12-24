// Flash rules driven through accepted actions.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { makeDeck } from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	BOARD_SIZE,
	FOUR_SEATS,
	makeCards,
	playTurn,
	startTable,
	step,
} from "../../../fixtures/cloudforest/flash-table-fixture.mjs";

import {
	ALL_AREAS,
	start,
} from "../../../fixtures/cloudforest/game-flash-fixture.mjs";
import { registerFlashResumeCases } from "./register-flash-resume-cases.mjs";

readPageInputs();

it("keeps unanswered questions ahead of questions already answered in the browser", () => {
	const cards = makeDeck(25);
	const answered = cards.slice(16).map(({ id }) => id);
	const { table } = start({ cards, histories: { [ALL_AREAS]: answered } });
	assert.deepEqual(
		table.flash.questions.map((id) => answered.includes(id)),
		[...Array(16).fill(false), ...Array(4).fill(true)],
	);
});

it("each board gets an ace when the independent stock has one for each", () => {
	const aceBands = ["ace", "ace"];
	const cards = makeCards([
		...Array(2 * BOARD_SIZE - aceBands.length).fill("low"),
		...aceBands,
	]);
	const aceIds = new Set(
		cards.filter((card) => card.band === "ace").map((card) => card.id),
	);
	const { engine, table: opening } = startTable({
		cards,
		seatCount: FOUR_SEATS,
		seed: 0,
	});
	assert.equal(opening.pool.filter((id) => aceIds.has(id)).length, 2);

	let table = opening;
	for (let turn = 0; turn < BOARD_SIZE; turn++) {
		table = step({
			engine,
			table: playTurn(engine, table),
			type: "next",
		}).table;
	}

	assert.equal(table.flash.index, 1);
	assert.ok(
		table.flash.questions.some((id) => aceIds.has(id)),
		"Board two must reserve an ace",
	);
});

it("the opening deal uses an ace when it can keep a full independent board", () => {
	const cards = makeCards([...Array(BOARD_SIZE).fill("low"), "ace"]);
	const [alternate] = cards;
	const ace = cards.at(-1);
	ace.rests_on = [...alternate.rests_on];

	const { table } = startTable({ cards, seed: 0 });
	assert.equal(table.pool.length, BOARD_SIZE);
	assert.equal(
		table.flash.questions[0],
		ace.id,
		"The ace can take its low-band alternate’s place",
	);
});

registerFlashResumeCases();
