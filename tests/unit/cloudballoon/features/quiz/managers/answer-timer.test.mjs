// The bar of the time left stands at the quiz clock's value and runs down from it to nothing in one straight run; under
// The bar uses the engine clock to resume from its current value.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import quizRules from "../../../../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import { applyClockInstant } from "../../../../../../src/cloudballoon/features/quiz/engine/answer-clock.mjs";
import {
	applySittingInput,
	buildSittingOpening,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import {
	applyClockReturn,
	applyClockState,
	applyClockVisibility,
	bindQuizClock,
	clearPendingSignals,
	isClockAvailable,
	isClockAway,
	showClockSignal,
	showTimer,
	startAnswerClock,
	stopClock,
	stopClockForAbsence,
} from "../../../../../../src/cloudballoon/features/quiz/managers/answer-timer.mjs";
import {
	applyDialog,
	stopDialog,
} from "../../../../../../src/cloudballoon/features/quiz/managers/dialog-state.mjs";
import {
	applyLiveCard,
	applySitting,
	stopReviewClockHold,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import timerWords from "../../../../../../src/cloudballoon/locales/timer.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import {
	question,
	rules,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const GIVEN_MS = 30000;

const HALF_SECOND_MS = 500;

const ONE_SECOND_MS = 1000;

const LAYOUT_READ = "layout read";

// the bar's draw, run on a stand-in for the bar that lists, in order, each property written and each layout read
const drawBar = (test, sitting, preference = "full") => {
	const events = [];
	const timer = {
		get offsetWidth() {
			events.push([LAYOUT_READ]);
			return 0;
		},
		style: { setProperty: (name, value) => events.push([name, Number(value)]) },
		dataset: {},
		querySelector: () => ({}),
	};
	supplyQuizDocument(test, {
		motionPreference: preference,
		words: { "timer.clock": "{minutes}:{seconds}" },
	});
	applySitting(sitting);
	applyLiveCard({ querySelector: () => timer });
	showTimer();
	return events;
};

const running = (at) => {
	const opened = buildSittingOpening({
		sittingId: 1,
		scope: "A",
		questions: [question("one")],
		rules,
		signalAt: resolveCountdownSignal,
		choiceOrders: { one: ["a", "b", "c"] },
		at: 0,
		visible: true,
		seconds: GIVEN_MS / 1000,
	});
	return applyClockInstant(opened.state, at).state;
};

describe("The bar of the time left", () => {
	it("shows the running clock's actual remainder without starting a transition in reduced motion", (test) => {
		assert.deepEqual(drawBar(test, running(10000), "reduce"), [
			["--run", 0],
			["--left", 20 / 30],
		]);
	});
	it("starts half a second past a tick strictly between the two whole-second values, then runs to nothing over the time left", (test) => {
		const left = (GIVEN_MS - HALF_SECOND_MS - ONE_SECOND_MS) / GIVEN_MS;
		assert.ok(
			left < 29 / 30 && left > 28 / 30,
			"the start lies between two whole-second values",
		);
		const [clear, stand, , run, toNothing] = drawBar(
			test,
			running(HALF_SECOND_MS + ONE_SECOND_MS),
		);
		assert.deepEqual(clear, ["--run", 0]);
		assert.equal(stand[0], "--left");
		assert.ok(
			Math.abs(stand[1] - left) < 1e-9,
			`the bar stands at ${stand[1]}, not ${left}`,
		);
		assert.deepEqual(
			[run, toNothing],
			[
				["--run", GIVEN_MS - HALF_SECOND_MS - ONE_SECOND_MS],
				["--left", 0],
			],
		);
	});
	it("after a pause and its resume the bar starts at the clock's value, with no run while the clock stands", (test) => {
		const paused = { ...running(10250), isRunning: false };
		const stood = drawBar(test, paused);
		assert.deepEqual(
			stood.map(([name]) => name),
			["--run", "--left"],
		);
		assert.equal(stood[0][1], 0);
		assert.ok(Math.abs(stood[1][1] - (GIVEN_MS - 10250) / GIVEN_MS) < 1e-9);
		const resumed = applySittingInput(paused, {
			type: "visibility",
			visible: true,
			at: 20000,
			sittingId: 1,
			round: 1,
			id: "one",
		}).state;
		const events = drawBar(test, resumed);
		const [, stand, , run] = events;
		assert.equal(run[1], resumed.remainingMs);
		assert.ok(Math.abs(stand[1] - resumed.remainingMs / GIVEN_MS) < 1e-9);
	});
});

const signalEvents = [
	{ signalId: "60", figure: 1 },
	{ signalId: "30", figure: 30 },
	{ signalId: "10", figure: 10 },
];

const labels = [
	"timer.oneMinuteLeft",
	"timer.thirtySecondsLeft",
	"timer.tenSecondsLeft",
];

const clockTickMs = 1000;

const clockVisit = (test) => {
	const lines = [];
	const dispatched = [];
	const opened = [];
	const intervals = [];
	const stem = {};
	const log = { append: (line) => lines.push(line) };
	const document = supplyQuizDocument(test, {
		nodes: { ".signal-log": log },
		words: {
			"timer.oneMinuteLeft": timerWords.oneMinuteLeft.one,
			"timer.thirtySecondsLeft": timerWords.thirtySecondsLeft,
			"timer.tenSecondsLeft": timerWords.tenSecondsLeft,
		},
		rules: quizRules,
		globals: {
			setInterval(callback, duration) {
				intervals.push({ callback, duration });
				return intervals.length;
			},
			clearInterval: () => undefined,
		},
	});
	document.hidden = false;
	document.createElement = (tag) => ({ tag, dataset: {} });
	applySitting(running(0));
	applyLiveCard({
		querySelector: (selector) => (selector === ".stem" ? stem : null),
	});
	bindQuizClock(
		(event) => dispatched.push(event),
		(...args) => opened.push(args),
	);
	applyClockReturn();
	stopReviewClockHold();
	test.after(() => {
		stopClock();
		stopDialog();
		applyClockReturn();
		clearPendingSignals();
		applySitting(null);
	});
	return { document, lines, dispatched, opened, intervals, stem };
};

it("announces all three countdown signals with their own label and figure", (test) => {
	const { lines } = clockVisit(test);
	for (const signal of signalEvents) showClockSignal(signal);
	assert.deepEqual(
		lines.map((line) => line.tag),
		["span", "span", "span"],
	);
	assert.deepEqual(
		lines.map((line) => line.dataset.label),
		labels,
	);
	assert.deepEqual(
		lines.map((line) => line.textContent),
		["1 minute left", "30 seconds left", "10 seconds left"],
	);
});

it("holds signals behind an open dialog and flushes each once in order when it closes", (test) => {
	const { lines } = clockVisit(test);
	applyDialog({ id: "dialog-set" }, null);
	for (const signal of signalEvents) showClockSignal(signal);
	assert.deepEqual(lines, []);

	stopDialog();
	applyClockState();
	assert.deepEqual(
		lines.map((line) => line.dataset.label),
		labels,
	);
	applyClockState();
	assert.deepEqual(
		lines.map((line) => line.dataset.label),
		labels,
	);
});

it("starts no clock interval in a hidden tab and dispatches a tagged tick at the visible clock interval", (test) => {
	const { document, dispatched, intervals } = clockVisit(test);
	document.hidden = true;
	startAnswerClock();
	assert.deepEqual(intervals, []);

	document.hidden = false;
	startAnswerClock();
	assert.equal(intervals.length, 1);
	assert.equal(intervals[0].duration, clockTickMs);
	intervals[0].callback();
	assert.deepEqual(dispatched, [
		{ sittingId: 1, round: 1, id: "one", type: "tick" },
	]);
});

it("stops the clock for an absence: a visible tab asks the visitor back, a hidden tab only pauses the engine clock", (test) => {
	const { document, dispatched, opened, intervals, stem } = clockVisit(test);
	assert.equal(isClockAway(), false);
	assert.equal(isClockAvailable(), true);

	document.hidden = true;
	stopClockForAbsence();
	assert.equal(isClockAway(), true);
	assert.equal(isClockAvailable(), false);
	assert.deepEqual(opened, []);
	assert.deepEqual(dispatched, [{ type: "visibility", visible: false }]);
	assert.deepEqual(intervals, []);

	document.hidden = false;
	stopClockForAbsence();
	assert.deepEqual(opened, [["dialog-away", stem]]);
	assert.equal(
		dispatched.length,
		1,
		"the away dialog replaces the engine pause",
	);
	assert.equal(
		isClockAvailable(),
		false,
		"a visible tab alone does not restart the clock",
	);

	applyClockReturn();
	assert.equal(isClockAvailable(), true);
});

it("opens the away dialog with the current question as its return target when the tab becomes visible", (test) => {
	const { document, opened, stem } = clockVisit(test);
	document.hidden = true;
	applyClockVisibility();
	assert.deepEqual(opened, []);

	document.hidden = false;
	applyClockVisibility();

	assert.deepEqual(opened, [["dialog-away", stem]]);
});

it("the published clock announces each eligible warning once per question", (test) => {
	const { lines } = clockVisit(test);
	for (const [seconds, minuteInstants, expected] of [
		[
			120,
			[1, 59999, 60000, 60001],
			["1 minute left", "30 seconds left", "10 seconds left"],
		],
		[60, [0, 1], ["30 seconds left", "10 seconds left"]],
	]) {
		const opening = buildSittingOpening({
			sittingId: 1,
			scope: "A",
			questions: [question("one")],
			rules: quizRules,
			signalAt: resolveCountdownSignal,
			choiceOrders: { one: ["a", "b", "c"] },
			at: 0,
			visible: true,
			seconds,
		});
		let state = opening.state;
		const start = lines.length;
		for (const instant of [
			...minuteInstants,
			(seconds - 30) * 1000 - 1,
			(seconds - 30) * 1000,
			(seconds - 30) * 1000 + 1,
			(seconds - 10) * 1000 - 1,
			(seconds - 10) * 1000,
			(seconds - 10) * 1000 + 1,
		]) {
			const result = applyClockInstant(state, instant);
			for (const event of result.events) showClockSignal(event);
			state = result.state;
		}
		assert.deepEqual(
			lines.slice(start).map((line) => line.textContent),
			expected,
		);
	}
});

it("hiding and returning during a verdict neither dispatches visibility nor opens Pause", (test) => {
	const { document, dispatched, opened, intervals } = clockVisit(test);
	const verdict = applySittingInput(running(0), {
		type: "pick",
		choice: "c",
		at: 1,
		sittingId: 1,
		round: 1,
		id: "one",
	}).state;
	assert.equal(verdict.phase, "verdict");
	applySitting(verdict);
	document.hidden = true;
	applyClockVisibility();
	document.hidden = false;
	applyClockVisibility();
	assert.deepEqual(dispatched, []);
	assert.deepEqual(opened, []);
	assert.deepEqual(intervals, []);
	assert.equal(isClockAway(), false);
});
