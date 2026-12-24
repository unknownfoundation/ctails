// Cloud Forest contract cases for table-time.

import { startLiveTable } from "../../../../../fixtures/cloudforest/live-table-fixture.mjs";
import { moveLiveClock } from "../../../../../fixtures/cloudforest/live-table-fixture.mjs";
import {
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
	draft as ruleBookFixtureDraft,
	doAction as ruleBookFixtureDoAction,
} from "../../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	buildInitialTime,
	applyElapsedTime,
	applyCoverChange,
	CHECKPOINT_MS,
} from "../../../../../../src/cloudforest/features/table/engine/table-time.mjs";
import { collectGame as collect } from "../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	lastCardGame,
	ladderGame as ladder,
	flashGame as flash,
} from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { config } from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	startTable,
	act,
} from "../../../../../fixtures/cloudforest/last-card-table-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { formatTableClock } from "../../../../../../src/cloudforest/features/ending/views/ending-clock.mjs";
import {
	tableSetup,
	questionPart,
} from "../../../../../support/cloudforest/build-markup.mjs";

const INSTANT_PATTERN = /instant/;
const CLASS_S60_PATTERN = /class="s60"/;
const ANSWER_START_PATTERN = /answer start/;
const NAME_TIMER_VALUE_CHECKED_PATTERN = /name="timer" value="180" checked/;
const NAME_TIMER_VALUE_CHECKED_EXPRESSION = /name="timer" value="120" checked/;
const CLASS_TIMER_CHOSEN_PATTERN = /class="timer-chosen"[^>]*>3:00/;

startPageInputs();
const clock = () => ({
	...buildInitialTime(1000),
	answerLeftMs: 180000,
	question: { id: "q" },
	signalSeconds: [60, 30, 10],
	rules: { shared: { timer: config.timer } },
});
describe("table time", () => {
	it("charges flight to the table and starts the answer at exactly its appearance", () => {
		const t = clock();
		assert.deepEqual(applyElapsedTime(t, 1900, 1900), []);
		assert.equal(t.activeMs, 900);
		assert.equal(t.answerLeftMs, 180000);
		applyElapsedTime(t, 1901, 1900);
		assert.equal(t.answerLeftMs, 179999);
	});

	it("advances only the table when the answer is absent or has already expired", () => {
		for (const balance of [null, 0]) {
			const t = { ...clock(), answerLeftMs: balance, question: null };
			assert.deepEqual(applyElapsedTime(t, 1500), []);
			assert.equal(t.answerLeftMs, balance);
			assert.equal(t.activeMs, 500);
			assert.deepEqual(t.signalsSent, []);
		}
	});

	it("refuses a non-finite answer start before changing either clock", () => {
		const t = clock();
		assert.throws(
			() => applyElapsedTime(t, 1900, NaN),
			new RegExp(ANSWER_START_PATTERN),
		);
		assert.equal(t.activeMs, 0);
		assert.equal(t.answerLeftMs, 180000);
	});
	it("crosses every signal, ten ticks and one horn in descending order once", () => {
		const t = clock();
		const events = applyElapsedTime(t, 181000);
		assert.deepEqual(
			events.filter((e) => e.type === "signal").map((e) => e.seconds),
			[60, 30, 10],
		);
		assert.deepEqual(
			events.filter((e) => e.type === "tick").map((e) => e.seconds),
			[10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
		);
		assert.equal(events.at(-1).type, "timeUp");
		assert.deepEqual(applyElapsedTime(t, 181001), []);
	});
	it("hide, an overlapping sleep, wake and reload hold both clocks until explicit resume", () => {
		const t = clock();
		applyElapsedTime(t, 18000);
		applyCoverChange(t, "hide", 18000);
		applyCoverChange(t, "sleep", 18001);
		applyCoverChange(t, "visible", 3618000);
		assert.equal(applyCoverChange(t, "resume", 3618000), false);
		applyCoverChange(t, "wake", 3618000);
		assert.deepEqual(applyElapsedTime(t, 3618000), []);
		assert.equal(t.answerLeftMs, 163000);
		assert.equal(applyCoverChange(t, "resume", 3618000), true);
		applyElapsedTime(t, 3619000);
		assert.equal(t.activeMs, 18000);
		t.answerLeftMs = null;
		applyElapsedTime(t, 3620000);
		assert.equal(t.activeMs, 19000);
		assert.equal(t.answerLeftMs, null);
	});
	it("deliver at the precise crossing and preserve delivered signals under a cover", () => {
		assert.equal(CHECKPOINT_MS, 5000);
		const t = clock();
		assert.deepEqual(applyElapsedTime(t, 60999), []);
		applyElapsedTime(t, 61000);
		assert.deepEqual(applyElapsedTime(t, 120999), []);
		assert.deepEqual(applyElapsedTime(t, 121000), [
			{ type: "signal", seconds: 60 },
		]);
		assert.deepEqual(t.signalsSent, [60]);
		assert.deepEqual(applyElapsedTime(t, 121000), []);
		assert.equal(applyCoverChange(t, "hide", 121000), true);
		assert.equal(t.visible, false);
		assert.equal(applyCoverChange(t, "resume", 121001), false);
		assert.equal(applyCoverChange(t, "visible", 121002), true);
		assert.equal(t.visible, true);
		assert.equal(t.runningSince, null);
		assert.equal(applyCoverChange(t, "resume", 121003), true);
		assert.deepEqual(t.covers, []);
		assert.deepEqual(applyElapsedTime(t, 121004), []);
		assert.equal(t.answerLeftMs, 59999);
		assert.throws(
			() => applyElapsedTime(t, 121003),
			new RegExp(INSTANT_PATTERN),
		);
		assert.throws(() => applyElapsedTime(t, NaN), new RegExp(INSTANT_PATTERN));
	});
	it("gives the one horn exactly at zero, after the final millisecond", () => {
		const t = clock();
		assert.equal(t.checkpointMs, 0);
		const before = applyElapsedTime(t, 180999);
		assert.equal(t.answerLeftMs, 1);
		assert.equal(before.filter((e) => e.type === "timeUp").length, 0);
		assert.deepEqual(applyElapsedTime(t, 181000), [
			{ type: "timeUp", id: "q" },
		]);
		assert.deepEqual(applyElapsedTime(t, 181001), []);
		assert.equal(t.answerLeftMs, 0);
		assert.equal(t.activeMs, 180001);
		assert.equal(applyCoverChange(t, "resume", 181001), false);
		applyCoverChange(t, "pause", 181001);
		applyCoverChange(t, "sleep", 181001);
		assert.equal(applyCoverChange(t, "resume", 181001), false);
	});
});

for (const currentGame of [collect, lastCardGame, ladder, flash]) {
	it(`${currentGame.id} reopens behind Pause when saved with the Leave sheet open`, async () => {
		const position = startBoardGame(currentGame, { count: 10 });
		const { table } = await position.loadPlayCheckpoint({
			...position.table,
			v: 18,
			covers: ["leave"],
			runningSince: null,
		});

		assert.deepEqual(table?.covers, ["pause"]);
		assert.ok(
			position.engine
				.listLegalActions(table)
				.some((action) => action.type === "resume"),
		);
	});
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
				.map(
					({ type, seconds: elapsedSeconds }) => `${type}:${elapsedSeconds}`,
				),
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
		[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((second) => `tick:${second}`),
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

// Measure both clocks over every tool that covers the table, including the time after closing them. The rules are a
// page of their own and cover nothing.

it("Pause stops both clocks until play resumes", () => {
	for (const [open, close] of [["pause", "resume"]]) {
		const { engine, table } = startTable();
		const question = act({ engine, table, type: "play" }).table;
		const covered = act({
			engine,
			table: question,
			type: open,
			fields: {},
			now: 1000,
		}).table;
		const resumed = act({
			engine,
			table: covered,
			type: close,
			fields: {},
			now: 4000,
		}).table;
		assert.deepEqual(
			[resumed.activeMs, resumed.answerLeftMs],
			[covered.activeMs, covered.answerLeftMs],
			open,
		);
		assert.equal(covered.runningSince, null, open);
		assert.deepEqual(resumed.covers, [], open);
		const ticking = act({
			engine,
			table: resumed,
			type: "clock",
			fields: {},
			now: 5000,
		}).table;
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
		it(`${id} keeps the clock clear across a rebuild and a draw`, () => {
			const match = game({ id, seats: id === "ladder" ? 1 : 2, length: 5 });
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
				const hand = t.zones[`hand:${t.turnSeat}`];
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
	startPageInputs();

	const start = startLiveTable;

	const clockAction = moveLiveClock;

	describe("Shared live table", () => {
		it("both clocks hold during a cover and active elapsed time leaves actions alone", () => {
			const position = start();
			position.act("choose");
			const { engine, table } = position;
			const prior = engine.listLegalActions(table);
			const active = clockAction({
				engine,
				table,
				type: "clock",
				now: table.runningSince + 1200,
			});
			assert.equal(active.activeMs, table.activeMs + 1200);
			assert.deepEqual(engine.listLegalActions(active), prior);
			const covered = clockAction({
				engine,
				table: active,
				type: "pause",
				now: active.runningSince,
			});
			const resumed = clockAction({
				engine,
				table: covered,
				type: "resume",
				now: 8000000,
			});
			assert.deepEqual(resumed.seatTimes, covered.seatTimes);
			assert.equal(
				Object.values(resumed.seatTimes).reduce((sum, time) => sum + time, 0),
				resumed.activeMs,
			);
			assert.equal(resumed.answerLeftMs, active.answerLeftMs);
			assert.deepEqual(engine.listLegalActions(resumed), prior);
		});

		it("renders the minute-to-hour boundary and accumulates separate turns", () => {
			assert.deepEqual([3599000, 3600000, 3661000].map(formatTableClock), [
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
	const inputs = ruleBookFixtureInputs,
		ruleBook = ruleBookFixtureRuleBook,
		tableFor = ruleBookFixtureTableFor,
		draft = ruleBookFixtureDraft,
		doAction = ruleBookFixtureDoAction;

	describe("site rule book", () => {
		it("Timer choices and signals come from site seconds", () => {
			const book = ruleBook(
				{},
				{
					...config,
					timer: { ...config.timer, chosen: 180, signals: [30, 10] },
				},
			);
			assert.equal(book.shared.timer.chosen, 180);
			assert.match(tableSetup(book), NAME_TIMER_VALUE_CHECKED_PATTERN);
			assert.doesNotMatch(
				tableSetup(book),
				NAME_TIMER_VALUE_CHECKED_EXPRESSION,
			);
			const {
				pieces: { timer },
			} = questionPart(book);
			assert.match(timer, CLASS_TIMER_CHOSEN_PATTERN);
			assert.doesNotMatch(timer, CLASS_S60_PATTERN);
			const engine = tableFor(book, "ladder");
			for (const refused of [240, null])
				assert.equal(
					engine.start(
						{
							...draft({ book, id: "ladder", seats: 1 }),
							answerSeconds: refused,
						},
						inputs,
					).table,
					null,
					String(refused),
				);
			const opening = engine.start(
				{ ...draft({ book, id: "ladder", seats: 1 }), answerSeconds: 180 },
				inputs,
			).table;
			assert.equal(opening.answerMs, 180000);
			const table = doAction({ engine, table: opening, type: "play" }).table;
			assert.equal(table.answerLeftMs, 180000);
			assert.deepEqual(
				doAction({ engine, table, type: "clock", fields: {}, now: 150000 })
					.events.filter((event) => event.type === "signal")
					.map((event) => event.seconds),
				[30],
			);
		});
	});
}
