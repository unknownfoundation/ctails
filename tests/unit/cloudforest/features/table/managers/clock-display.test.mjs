// projects one elapsed reading and duration at a minute boundary.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/clock-display.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { ownerClock } from "../../../../../browser/cloudforest/support/table-clock.mjs";
import "../../../../../../src/cloudforest/features/table/views/clock-display.mjs";

const TEXT_PATTERN = /H/;

it("projects one elapsed reading and duration at a minute boundary", () => {
	const receives = [];
	const paint = runForestModules({
		paths: ["features/table/managers/clock-display.mjs"],
		source: "paintTableClock",
		sandbox: {
			table: {},
			findElement: () => undefined,
			MILLISECONDS_PER_SECOND: 1000,
			SECONDS_PER_MINUTE: 60,
			paintElapsedClocks: ({ reading, duration }) =>
				receives.push([reading, duration]),
		},
		options: {
			skipInitializers: ["features/table/managers/clock-display.mjs"],
		},
	});
	paint({ activeMs: 59999 });
	paint({ activeMs: 60000 });
	assert.deepEqual(receives, [
		["00:00:59", "PT0H0M59S"],
		["00:01:00", "PT0H1M0S"],
	]);
});

it("elapsed game time shows each second in HH:MM:SS", () => {
	const readings = [];
	const context = {
		gameData: { shared: { timer: { signals: [], lastTicks: [] } } },
		table: {},
		findElement: () => ({}),
		MILLISECONDS_PER_SECOND: 1000,
		SECONDS_PER_MINUTE: 60,
	};
	runForestModules({
		paths: [
			"features/table/managers/clock-display.mjs",
			"features/table/views/clock-display.mjs",
		],
		source:
			"\npaintElapsed=(_element,reading,duration)=>capture(reading,duration);" +
			"\npaintTableClock({activeMs:751000}); paintTableClock({activeMs:752000});",
		sandbox: {
			...context,
			capture: (reading, duration) => {
				if (TEXT_PATTERN.test(duration)) readings.push(reading);
			},
		},
	});
	// the heading and the pause show the one reading of the game's time
	assert.deepEqual(readings, ["00:12:31", "00:12:31", "00:12:32", "00:12:32"]);
});

it("the elapsed clock probe paints the same reading in the table and Pause", () => {
	const { paint, title, pause } = ownerClock();
	paint({ activeMs: 1860000 });
	for (const time of [title, pause])
		assert.deepEqual(
			[time.textContent, time.dateTime],
			["00:31:00", "PT0H31M0S"],
		);
});

const probeQuestionClock = () => {
	const painted = [];
	const sandbox = {
		gameData: {
			shared: { timer: { signals: [60, 10, 30], lastTicks: [3, 2, 1] } },
		},
		lanternLooks: { 10: "red", 30: "amber", 3: "red" },
		table: { name: "table" },
		lantern: { name: "lantern" },
		questionWindow: { name: "window" },
		findElement: () => undefined,
		selectElements: () => [],
		MILLISECONDS_PER_SECOND: 1000,
		SECONDS_PER_MINUTE: 60,
		resolveCountdownSignal,
		answerSecondsOf: (milliseconds) => milliseconds / 1000,
		formatClockFigure: (seconds) => `figure ${seconds}`,
		formatWord: (key, values) =>
			key + (values ? ` ${JSON.stringify(values)}` : ""),
		writeSpokenWord: (text) => painted.push(["spoken", text]),
		paintQuestionSignal: (_page, { signal, look, reading }) =>
			painted.push(["signal", signal, look, reading]),
		paintQuestionClockWords: ({ message: text, isWarning }) =>
			painted.push(["words", text, isWarning]),
		paintTableSignal: (_table, signal) => painted.push(["table", signal]),
	};
	const { startClockDisplay, paintQuestionClock } = runForestModules({
		paths: ["features/table/managers/clock-display.mjs"],
		source: "({ startClockDisplay, paintQuestionClock })",
		sandbox,
		options: {
			skipInitializers: ["features/table/managers/clock-display.mjs"],
		},
	});
	startClockDisplay();
	const paint = ({ answerMs, answerLeftMs, events = [], question = {} }) => {
		painted.length = 0;
		paintQuestionClock({ answerMs, answerLeftMs, question }, events);
		return painted.map((entry) => entry.slice());
	};
	return { paint };
};

const SPOKEN = [{ type: "signal" }];

it("shows an answer that has not reached a signal with the plain prompt and no warning", () => {
	const { paint } = probeQuestionClock();

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 44200 }), [
		["signal", "0", "0", "figure 45"],
		["words", "timer.toAnswer", false],
	]);
});

it("names the signal an answer has reached, looks it up for the lantern and speaks it once its signal event comes", () => {
	const { paint } = probeQuestionClock();
	const warning = 'timer.secondsLeft {"count":30}';

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 25000 }), [
		["signal", "30", "amber", "figure 25"],
		["words", warning, true],
	]);
	assert.deepEqual(
		paint({ answerMs: 45000, answerLeftMs: 25000, events: SPOKEN }).at(-1),
		["spoken", warning],
	);
	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 8000 })[0], [
		"signal",
		"10",
		"red",
		"figure 8",
	]);
});

it("counts the last ticks out as the first tick's signal, and says a whole minute in minutes", () => {
	const { paint } = probeQuestionClock();

	assert.deepEqual(paint({ answerMs: 45000, answerLeftMs: 2000 }), [
		["signal", "3", "red", "figure 2"],
		["words", 'timer.secondsLeft {"count":2}', false],
	]);
	assert.deepEqual(paint({ answerMs: 120000, answerLeftMs: 60000 }).at(-1), [
		"words",
		'timer.minutesLeft {"count":1}',
		true,
	]);
});

it("clears the table signal when no question stands and leaves it while a revealed question stands", () => {
	const { paint } = probeQuestionClock();

	assert.deepEqual(
		paint({ answerMs: 45000, answerLeftMs: 0, events: [], question: null }),
		[["table", "0"]],
	);
	assert.deepEqual(
		paint({
			answerMs: 45000,
			answerLeftMs: 0,
			events: [],
			question: { revealed: true },
		}),
		[],
	);
});
