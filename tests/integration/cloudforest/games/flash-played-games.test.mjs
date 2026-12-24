// Flash rules driven through accepted actions.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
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
	next,
	finish,
} from "../../../fixtures/cloudforest/game-flash-fixture.mjs";
import { registerFlashResumeCases } from "./register-flash-resume-cases.mjs";

startPageInputs();

it("refuses each invalid Flash board layout and verifies the opening used for restoration", () => {
	const cards = makeDeck(20);
	const { table } = start({ cards });
	const context = {
		card: (id) => cards.find((card) => card.id === id),
		opening: () => table,
	};
	const swap = (list) => [list[1], list[0], ...list.slice(2)];
	assert.equal(flash.isGamePositionValid(table, context), true);
	for (const [name, change] of [
		["missing board", (t) => Object.assign(t, { flash: null })],
		["wrong board index", (t) => Object.assign(t.flash, { index: 1 })],
		["wrong board total", (t) => Object.assign(t.flash, { total: 2 })],
		["live report", (t) => Object.assign(t, { report: {} })],
		["unexpected stock", (t) => t.stock.push("foreign")],
		["unexpected zone", (t) => Object.assign(t.zones, { extra: [] })],
		[
			"laid places as a string",
			(t) => Object.assign(t.zones, { laid: "flash-0-0" }),
		],
		[
			"bindings as an array",
			(t) => {
				t.flash.slots = [];
			},
		],
		[
			"bindings missing",
			(t) => {
				t.flash.slots = null;
			},
		],
		[
			"laid length",
			(t) => {
				t.zones.laid.pop();
			},
		],
		[
			"absent question list",
			(t) => {
				t.flash.questions = null;
			},
		],
		[
			"short question list",
			(t) => {
				t.flash.questions.pop();
			},
		],
		[
			"foreign question",
			(t) => {
				t.flash.questions[2] = "elsewhere";
			},
		],
		[
			"different reservation order",
			(t) => {
				t.flash.questions = swap(t.flash.questions);
			},
		],
		[
			"absent draw order",
			(t) => {
				t.flash.ordered = null;
			},
		],
		[
			"short draw order",
			(t) => {
				t.flash.ordered.pop();
			},
		],
		[
			"duplicate in draw order",
			(t) => {
				t.flash.ordered[2] = t.flash.ordered[1];
			},
		],
		[
			"foreign record in draw order",
			(t) => {
				t.flash.ordered[2] = "elsewhere";
			},
		],
		[
			"different draw order",
			(t) => {
				t.flash.ordered = swap(t.flash.ordered);
			},
		],
		[
			"active seat",
			(t) => {
				t.turnSeat = "seat-1";
			},
		],
		[
			"early verdict",
			(t) => {
				t.results.push({ id: "03" });
			},
		],
	]) {
		const broken = structuredClone(table);
		change(broken);
		assert.doesNotThrow(
			() =>
				assert.equal(flash.isGamePositionValid(broken, context), false, name),
			name,
		);
	}
	for (const [name, opened] of [
		["missing opening", null],
		["different starter", { ...table, starter: "seat-1" }],
		["different draw count", { ...table, draws: table.draws + 1 }],
		["different pool order", { ...table, pool: swap(table.pool) }],
	])
		assert.doesNotThrow(
			() =>
				assert.equal(
					flash.isGamePositionValid(table, {
						...context,
						opening: () => opened,
					}),
					false,
					name,
				),
			name,
		);
});

it("refuses a single disagreement in the open Flash question and its binding", () => {
	const cards = makeDeck(20);
	const position = start({ cards });
	const opening = position.table;
	const context = {
		card: (id) => cards.find((card) => card.id === id),
		opening: () => opening,
	};
	position.act("choose");
	const open = position.table;
	const slot = "flash-0-0";
	assert.equal(flash.isGamePositionValid(open, context), true);
	for (const [name, change] of [
		[
			"missing asked slot",
			(t) => {
				t.asked = [];
				t.flash.slots = {};
			},
		],
		[
			"unknown asked slot",
			(t) => {
				t.asked[0] = "outside";
			},
		],
		[
			"different active slot",
			(t) => {
				t.question.slotId = "flash-0-1";
			},
		],
		[
			"wrong owner",
			(t) => {
				t.question.owner = "stock";
			},
		],
		[
			"different reserved question",
			(t) => {
				t.flash.slots[slot] = "01";
			},
		],
		[
			"extra answer seat",
			(t) => {
				t.question.seats.push("seat-1");
			},
		],
		[
			"wrong answer seat",
			(t) => {
				t.question.seats[0] = "seat-1";
			},
		],
	]) {
		const broken = structuredClone(open);
		change(broken);
		assert.equal(flash.isGamePositionValid(broken, context), false, name);
	}

	position.act("show");
	position.act("mark", { outcome: "right" });
	const noVerdict = { ...position.table, results: [] };
	assert.equal(
		flash.isGamePositionValid(noVerdict, context),
		false,
		"a judged question needs its verdict",
	);
	position.act("next");
	position.answer("right");
	const wrongQuestion = structuredClone(position.table);
	wrongQuestion.question.slotId = slot;
	wrongQuestion.question.id = "03";
	assert.equal(
		flash.isGamePositionValid(wrongQuestion, context),
		false,
		"a verdict must keep the latest slot open",
	);
});

it("replays earlier Flash verdicts, their slots and scoring across a board and a pass", () => {
	const cards = makeDeck(23);
	const position = start({ cards, seats: 4 });
	const opening = position.table;
	const context = {
		card: (id) => cards.find((card) => card.id === id),
		opening: () => opening,
	};
	for (let turn = 0; turn < 24; turn++) next(position, "right");
	const played = position.table;
	assert.doesNotThrow(() =>
		assert.equal(flash.isGamePositionValid(played, context), true),
	);
	for (const [name, alter] of [
		[
			"different draw order",
			(t) => {
				[t.flash.ordered[0], t.flash.ordered[1]] = [
					t.flash.ordered[1],
					t.flash.ordered[0],
				];
			},
		],
		[
			"wrong board prefix",
			(t) => {
				t.results[0].slotId = "flash-8-0";
			},
		],
		[
			"invalid slot index",
			(t) => {
				t.results[0].slotId = "flash-0-20";
			},
		],
		[
			"malformed slot index",
			(t) => {
				t.results[0].slotId = "flash-0-NaN";
			},
		],
		[
			"fractional slot index",
			(t) => {
				t.results[0].slotId = "flash-0-0.5";
			},
		],
		[
			"old slot repeated",
			(t) => {
				t.results[6].slotId = "flash-0-0";
			},
		],
		[
			"wrong pass",
			(t) => {
				const [late, early] = [t.results[23], t.results[20]];
				[early.slotId, late.slotId] = [late.slotId, early.slotId];
				[early.id, late.id] = [late.id, early.id];
				[t.asked[0], t.asked[3]] = [t.asked[3], t.asked[0]];
			},
		],
		[
			"other available question",
			(t) => {
				t.results[3].id = "08";
			},
		],
		[
			"different current binding",
			(t) => {
				t.flash.slots["flash-1-0"] = "21";
			},
		],
		[
			"different current slot order",
			(t) => {
				[t.asked[0], t.asked[1]] = [t.asked[1], t.asked[0]];
			},
		],
		[
			"wrong previous seat",
			(t) => {
				t.results[0].seat = "seat-1";
			},
		],
		[
			"wrong previous points",
			(t) => {
				t.results[0].delta = 100;
			},
		],
	]) {
		const changed = structuredClone(played);
		alter(changed);
		assert.doesNotThrow(
			() =>
				assert.equal(flash.isGamePositionValid(changed, context), false, name),
			name,
		);
	}
});

it("rejects a question whose ID is outside the board", () => {
	const cards = makeDeck(20);
	const position = start({ cards });
	position.act("choose");
	const table = structuredClone(position.table);
	table.question.id = table.asked[0] = "unlaid";
	assert.equal(
		flash.isGamePositionValid(table, {
			card: (id) => cards.find((card) => card.id === id),
		}),
		false,
	);
});

it("rejects a live position after the last Continue", () => {
	const cards = makeDeck(20);
	const ended = finish(start({ cards, seats: 1 }));
	const live = { ...ended, report: null, endReason: null, phase: "choose" };
	assert.equal(
		flash.isGamePositionValid(live, {
			card: (id) => cards.find((card) => card.id === id),
		}),
		false,
	);
});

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
