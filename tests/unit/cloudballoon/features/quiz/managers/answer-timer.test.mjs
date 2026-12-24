// The bar of the time left stands at the quiz clock's value and runs down from it to nothing in one straight run; under
// The bar uses the engine clock to resume from its current value.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	applyClockReturn,
	showClockSignal,
	bindQuizClock,
	showTimerBar,
	startAnswerClock,
	stopClock,
	applyClockState,
	applyClockVisibility,
	clearPendingSignals,
	isClockAvailable,
	isClockAway,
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
import quizRules from "../../../../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import {
	buildSittingOpening,
	applySittingInput,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import { applyClockInstant } from "../../../../../../src/cloudballoon/features/quiz/engine/answer-clock.mjs";
import {
	question,
	rules,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

const GIVEN_MS = 30000;
const HALF_SECOND_MS = 500;
const ONE_SECOND_MS = 1000;
const LAYOUT_READ = "layout read";

// the bar's draw, run on a stand-in for the bar that lists, in order, each property written and each layout read
function drawBar(sitting, preference = "full") {
	const events = [];
	const timer = {
		get offsetWidth() {
			events.push([LAYOUT_READ]);
			return 0;
		},
		style: { setProperty: (name, value) => events.push([name, Number(value)]) },
	};
	showTimerBar(timer, sitting, {
		document: { documentElement: {} },
		getComputedStyle: () => ({ getPropertyValue: () => preference }),
	});
	return events;
}

function running(at) {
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
}

describe("The bar of the time left", () => {
	it("shows the running clock's actual remainder without starting a transition in reduced motion", () => {
		assert.deepEqual(drawBar(running(10000), "reduce"), [
			["--run", 0],
			["--left", 20 / 30],
		]);
	});
	it("starts half a second past a tick strictly between the two whole-second values, then runs to nothing over the time left", () => {
		const left = (GIVEN_MS - HALF_SECOND_MS - ONE_SECOND_MS) / GIVEN_MS;
		assert.ok(
			left < 29 / 30 && left > 28 / 30,
			"the start lies between two whole-second values",
		);
		const [clear, stand, , run, toNothing] = drawBar(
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
	it("reads the layout between standing at the clock's value and starting the run, so the run begins from that value", () => {
		const events = drawBar(running(ONE_SECOND_MS));
		const layout = events.findIndex(([name]) => name === LAYOUT_READ);
		assert.ok(
			layout > events.findIndex(([name]) => name === "--left"),
			"the layout is read before the value stands",
		);
		assert.ok(
			layout < events.findIndex(([name], at) => name === "--run" && at > 0),
			"the layout is read after the run starts",
		);
	});
	it("after a pause and its resume the bar starts at the clock's value, with no run while the clock stands", () => {
		const paused = { ...running(10250), isRunning: false };
		const stood = drawBar(paused);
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
		const events = drawBar(resumed);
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
const clockTickMs = 250;

function clockVisit(test) {
	const lines = [];
	const dispatched = [];
	const opened = [];
	const intervals = [];
	const stem = {};
	const log = { append: (line) => lines.push(line) };
	const document = supplyQuizDocument(test, {
		nodes: { ".signal-log": log },
		words: {
			"timer.oneMinuteLeft": "{n} minute left",
			"timer.thirtySecondsLeft": "{n} seconds left",
			"timer.tenSecondsLeft": "{n} seconds left",
		},
		rules: quizRules,
		css: {
			getPropertyValue(name) {
				assert.equal(name, "--clock-tick");
				return "250ms";
			},
		},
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
}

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
