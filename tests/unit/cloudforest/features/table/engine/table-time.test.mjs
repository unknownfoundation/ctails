// Cloud Forest contract cases for table-time.

import { startLiveTable } from "../../../../../support/cloudforest/live-table-fixture.mjs";
import { moveLiveClock } from "../../../../../support/cloudforest/live-table-fixture.mjs";
import * as ruleBookFixture from "../../../../../support/cloudforest/rule-book-fixture.mjs";
import { initializePageInputs } from "../../../../../../src/cloudforest/pages/page-inputs.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	initialTime,
	settleTime,
	changeCover,
	CHECKPOINT_MS,
} from "../../../../../../src/cloudforest/features/table/engine/table-time.mjs";
import { collectGame as collect } from "../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	lastCardGame,
	ladderGame as ladder,
	flashGame as flash,
} from "../../../../../../src/cloudforest/pages/scheduled-rules.mjs";
import { startBoardGame } from "../../../../../support/cloudforest/board-game-position.mjs";
import { CONFIG } from "../../../../../../src/cloudforest/pages/page-settings.mjs";
import {
	startTable,
	act,
} from "../../../../../support/cloudforest/last-card-table-fixture.mjs";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";
import { tableClock } from "../../../../../../src/cloudforest/features/ending/views/ending-clock.mjs";
import {
	tableSetup,
	questionPart,
} from "../../../../../support/cloudforest/build-markup.mjs";

initializePageInputs();
const clock = () => ({
	...initialTime(1000),
	answerLeftMs: 180000,
	question: { id: "q" },
	signalSeconds: [60, 30, 10],
	rules: { shared: { timer: CONFIG.timer } },
});
describe("table time", () => {
	it("charges flight to the table and starts the answer at exactly its appearance", () => {
		const t = clock();
		assert.deepEqual(settleTime(t, 1900, 1900), []);
		assert.equal(t.activeMs, 900);
		assert.equal(t.answerLeftMs, 180000);
		settleTime(t, 1901, 1900);
		assert.equal(t.answerLeftMs, 179999);
	});

	it("advances only the table when the answer is absent or has already expired", () => {
		for (const balance of [null, 0]) {
			const t = { ...clock(), answerLeftMs: balance, question: null };
			assert.deepEqual(settleTime(t, 1500), []);
			assert.equal(t.answerLeftMs, balance);
			assert.equal(t.activeMs, 500);
			assert.deepEqual(t.signalsSent, []);
		}
	});

	it("refuses a non-finite answer start before changing either clock", () => {
		const t = clock();
		assert.throws(() => settleTime(t, 1900, NaN), /answer start/);
		assert.equal(t.activeMs, 0);
		assert.equal(t.answerLeftMs, 180000);
	});
	it("12 crosses every signal, ten ticks and one horn in descending order once", () => {
		const t = clock();
		const events = settleTime(t, 181000);
		assert.deepEqual(
			events.filter((e) => e.type === "signal").map((e) => e.seconds),
			[60, 30, 10],
		);
		assert.deepEqual(
			events.filter((e) => e.type === "tick").map((e) => e.seconds),
			[10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
		);
		assert.equal(events.at(-1).type, "timeUp");
		assert.deepEqual(settleTime(t, 181001), []);
	});
	it("13 hide, an overlapping sleep, wake and reload hold both clocks until explicit resume", () => {
		const t = clock();
		settleTime(t, 18000);
		changeCover(t, "hide", 18000);
		changeCover(t, "sleep", 18001);
		changeCover(t, "visible", 3618000);
		assert.equal(changeCover(t, "resume", 3618000), false);
		changeCover(t, "wake", 3618000);
		assert.deepEqual(settleTime(t, 3618000), []);
		assert.equal(t.answerLeftMs, 163000);
		assert.equal(changeCover(t, "resume", 3618000), true);
		settleTime(t, 3619000);
		assert.equal(t.activeMs, 18000);
		t.answerLeftMs = null;
		settleTime(t, 3620000);
		assert.equal(t.activeMs, 19000);
		assert.equal(t.answerLeftMs, null);
	});
	it("12 and 38 deliver at the precise crossing and preserve delivered signals under a cover", () => {
		assert.equal(CHECKPOINT_MS, 5000);
		const t = clock();
		assert.deepEqual(settleTime(t, 60999), []);
		settleTime(t, 61000);
		assert.deepEqual(settleTime(t, 120999), []);
		assert.deepEqual(settleTime(t, 121000), [{ type: "signal", seconds: 60 }]);
		assert.deepEqual(t.signalsSent, [60]);
		assert.deepEqual(settleTime(t, 121000), []);
		assert.equal(changeCover(t, "hide", 121000), true);
		assert.equal(t.visible, false);
		assert.equal(changeCover(t, "resume", 121001), false);
		assert.equal(changeCover(t, "visible", 121002), true);
		assert.equal(t.visible, true);
		assert.equal(t.runningSince, null);
		assert.equal(changeCover(t, "resume", 121003), true);
		assert.deepEqual(t.covers, []);
		assert.deepEqual(settleTime(t, 121004), []);
		assert.equal(t.answerLeftMs, 59999);
		assert.throws(() => settleTime(t, 121003), /instant/);
		assert.throws(() => settleTime(t, NaN), /instant/);
	});
	it("12 gives the one horn exactly at zero, after the final millisecond", () => {
		const t = clock();
		assert.equal(t.checkpointMs, 0);
		const before = settleTime(t, 180999);
		assert.equal(t.answerLeftMs, 1);
		assert.equal(before.filter((e) => e.type === "timeUp").length, 0);
		assert.deepEqual(settleTime(t, 181000), [{ type: "timeUp", id: "q" }]);
		assert.deepEqual(settleTime(t, 181001), []);
		assert.equal(t.answerLeftMs, 0);
		assert.equal(t.activeMs, 180001);
		assert.equal(changeCover(t, "resume", 181001), false);
		changeCover(t, "pause", 181001);
		changeCover(t, "sleep", 181001);
		assert.equal(changeCover(t, "resume", 181001), false);
	});
});

for (const game of [collect, lastCardGame, ladder, flash]) {
	it(
		"FN.15 " +
			game.id +
			" reopens behind Pause when saved with the Leave sheet open",
		async () => {
			const position = startBoardGame(game, { count: 10 });
			const { table } = await position.restore({
				...position.table,
				v: 18,
				covers: ["leave"],
				runningSince: null,
			});

			assert.deepEqual(table?.covers, ["pause"]);
			assert.ok(
				position.engine
					.legalActions(table)
					.some((action) => action.type === "resume"),
			);
		},
	);
}

// The answer clock warns once at thirty seconds and counts the last ten aloud, so a player does not lose a turn unawares.

const SECOND = 1000;

function clockEvents(position, seconds, { pauseAt } = {}) {
	const seen = [];
	for (let second = 0; second < seconds; second++) {
		if (second === pauseAt) {
			position.act("pause");
			position.act("resume");
		}
		position.act("clock", {}, SECOND);
		seen.push(
			...position.events
				.filter(({ type }) => type === "signal" || type === "tick")
				.map(({ type, seconds }) => type + ":" + seconds),
		);
	}
	return seen;
}

it("the answer clock warns once at thirty seconds and then counts down from ten to one", () => {
	const position = startBoardGame(ladder, { count: 10, seconds: 60 });
	position.act("play");
	const seen = clockEvents(position, 59);
	assert.deepEqual(
		seen.filter((event) => event.startsWith("signal")),
		["signal:30"],
	);
	assert.deepEqual(
		seen.filter((event) => event.startsWith("tick")),
		[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((second) => "tick:" + second),
	);
});

it("a pause around the warning neither repeats nor loses it", () => {
	const position = startBoardGame(ladder, { count: 10, seconds: 60 });
	position.act("play");
	const seen = clockEvents(position, 59, { pauseAt: 30 });
	assert.deepEqual(
		seen.filter((event) => event.startsWith("signal")),
		["signal:30"],
	);
});

// OX.22 measures both clocks over every tool that covers the table, including the time after closing them; the rules are a
// page of their own and cover nothing.

it("OX.22 Pause stops both clocks until play resumes", () => {
	for (const [open, close] of [["pause", "resume"]]) {
		const { engine, table } = startTable();
		const question = act(engine, table, "play").table;
		const covered = act(engine, question, open, {}, 1000).table;
		const resumed = act(engine, covered, close, {}, 4000).table;
		assert.deepEqual(
			[resumed.activeMs, resumed.answerLeftMs],
			[covered.activeMs, covered.answerLeftMs],
			open,
		);
		assert.equal(covered.runningSince, null, open);
		assert.deepEqual(resumed.covers, [], open);
		const ticking = act(engine, resumed, "clock", {}, 5000).table;
		assert.deepEqual(
			[ticking.activeMs, ticking.answerLeftMs],
			[resumed.activeMs + 1000, resumed.answerLeftMs - 1000],
			open,
		);
	}
});

// Time spent pressing the deck cannot consume any of the next answer's clock.

describe("Answer clock during takes", () => {
	for (const id of ["last-card", "ladder", "collect"])
		it(id + " keeps the clock clear across a rebuild and a draw", () => {
			const match = game(id, id === "ladder" ? 1 : 2, 5);
			const t = match.table;
			const available = t.zones.deck.splice(1);
			t.zones.pile.push(...available);
			if (id === "collect") {
				match.press(match.actions("play")[0]);
				match.answer("right");
				match.choose("next");
			} else if (id === "last-card") {
				const card = match
					.actions("play")
					.find((a) => t.cardPlaces[a.id].kind === "king");
				assert.ok(card, "opening has a king for the two-card penalty");
				match.press(card);
				match.answer("wrong");
				match.choose("next");
			} else {
				const hand = t.zones["hand:" + t.turnSeat];
				for (const card of hand.splice(1)) {
					delete t.cardQuestions[card];
					t.zones.pile.push(card);
				}
				t.zones.pile.push(t.zones.deck.shift());
				match.playCard();
				match.answer("wrong");
				match.choose("next");
			}
			const before = match.table;
			assert.equal(before.answerLeftMs, null);
			match.press(match.actions("draw")[0], before.answerMs * 2);
			assert.equal(match.table.answerLeftMs, null);
			assert.equal(match.table.answerDeadline, undefined);
			assert.equal(match.table.rebuilds, 1);
			assert.ok(
				!match.events.some((e) =>
					["questionOpened", "timeUp", "signal"].includes(e.type),
				),
			);
		});
});

{
	initializePageInputs();

	const start = startLiveTable;

	const clockAction = moveLiveClock;

	describe("Shared live table", () => {
		it("1.11 both clocks hold during a cover and active elapsed time leaves actions alone", () => {
			const position = start();
			position.act("choose");
			const { engine, table } = position;
			const prior = engine.legalActions(table);
			const active = clockAction(
				engine,
				table,
				"clock",
				table.runningSince + 1200,
			);
			assert.equal(active.activeMs, table.activeMs + 1200);
			assert.deepEqual(engine.legalActions(active), prior);
			const covered = clockAction(engine, active, "pause", active.runningSince);
			const resumed = clockAction(engine, covered, "resume", 8000000);
			assert.deepEqual(resumed.seatTimes, covered.seatTimes);
			assert.equal(
				Object.values(resumed.seatTimes).reduce((sum, time) => sum + time, 0),
				resumed.activeMs,
			);
			assert.equal(resumed.answerLeftMs, active.answerLeftMs);
			assert.deepEqual(engine.legalActions(resumed), prior);
		});

		it("1.12 renders the minute-to-hour boundary and accumulates separate turns", () => {
			assert.deepEqual([3599000, 3600000, 3661000].map(tableClock), [
				"59:59",
				"1:00:00",
				"1:01:01",
			]);
			const position = start();
			for (let turn = 0; turn < 3; turn++) {
				position.answer();
				position.act("next", {}, 1500);
			}
			const { table } = position;
			assert.ok(Object.values(table.seatTimes).every((time) => time > 0));
			assert.equal(
				Object.values(table.seatTimes).reduce((sum, time) => sum + time, 0),
				table.activeMs,
			);
		});
	});
}

{
	const { inputs, ruleBook, tableFor, draft, doAction } = ruleBookFixture;

	describe("site rule book", () => {
		it("Timer choices and signals come from site seconds", () => {
			const book = ruleBook(
				{},
				{
					...CONFIG,
					timer: { ...CONFIG.timer, chosen: 180, signals: [30, 10] },
				},
			);
			assert.equal(book.shared.timer.chosen, 180);
			assert.match(tableSetup(book), /name="timer" value="180" checked/);
			assert.doesNotMatch(tableSetup(book), /name="timer" value="120" checked/);
			const {
				pieces: { timer },
			} = questionPart(book);
			assert.match(timer, /class="s0"[^>]*>3:00/);
			assert.doesNotMatch(timer, /class="s60"/);
			const engine = tableFor(book, "ladder");
			for (const refused of [240, null])
				assert.equal(
					engine.start(
						{ ...draft(book, "ladder", 1), answerSeconds: refused },
						inputs,
					).table,
					null,
					String(refused),
				);
			const opening = engine.start(
				{ ...draft(book, "ladder", 1), answerSeconds: 180 },
				inputs,
			).table;
			assert.equal(opening.answerMs, 180000);
			const table = doAction(engine, opening, "play").table;
			assert.equal(table.answerLeftMs, 180000);
			assert.deepEqual(
				doAction(engine, table, "clock", {}, 150000)
					.events.filter((event) => event.type === "signal")
					.map((event) => event.seconds),
				[30],
			);
		});
	});
}
