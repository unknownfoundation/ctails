// Exercise the verdict and event handler with their page, clock and sound effects held still.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applySittingInput,
	buildQuestionControls,
	buildSittingOpening,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import { applyClockVisibility } from "../../../../../../src/cloudballoon/features/quiz/managers/answer-timer.mjs";
import { buildQuestionView } from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import {
	applySittingTransition,
	bindQuizSession,
} from "../../../../../../src/cloudballoon/features/quiz/managers/quiz-session.mjs";
import {
	applySitting,
	sittingState,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import { renderChoiceFace } from "../../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import {
	answerHistoryOf as answers,
	question,
	rules,
	storeOf,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { feature } from "../../../../../fixtures/cloudballoon/quiz-session-fixture.mjs";

const openReviewQuestion = () =>
	buildSittingOpening({
		sittingId: "review",
		scope: "A",
		questions: [question("one")],
		choiceOrders: { one: ["a", "b", "c"] },
		at: 0,
		rules,
		signalAt: resolveCountdownSignal,
	}).state;

const NEW_QUIZ_EVENT_PATTERN = /newQuizEvent/;

const RETURN_LINKS = "a[href]";

const bindSession = (test, { begin = () => undefined, flight = {} } = {}) => {
	const listeners = { document: [], link: null, retry: null, again: null };
	const heading = {
		focused: null,
		focus(options) {
			this.focused = options;
		},
	};
	const world = { dataset: { state: "report" } };
	const scrolls = [];
	const link = {
		matches: (selector) => selector === ".other-quizzes",
		addEventListener: (_type, listener) => {
			listeners.link = listener;
		},
	};
	const retry = {
		addEventListener: (_type, listener) => {
			listeners.retry = listener;
		},
	};
	const again = {
		addEventListener: (_type, listener) => {
			listeners.again = listener;
		},
	};
	const end = {
		querySelector: (selector) => (selector === ".retry" ? retry : null),
		querySelectorAll: (selector) =>
			({ ".again": [again], [RETURN_LINKS]: [link] })[selector] ?? [],
	};
	const document = supplyQuizDocument(test, {
		nodes: {
			"#end": end,
			".world": world,
			".questions": { replaceChildren: () => undefined },
			"#home-heading": heading,
		},
		lists: { ".question": [{ cloneNode: () => ({}) }] },
		words: { "site.name": "Cloud Balloon" },
		window: {
			addEventListener: () => undefined,
			scrollTo: (position) => scrolls.push(position),
		},
	});
	document.addEventListener = (type, listener) =>
		listeners.document.push([type, listener]);
	bindQuizSession(
		begin,
		{
			bindScoreFlightEndings: () => undefined,
			...flight,
		},
		() => false,
	);
	return { listeners, heading, world, scrolls, document };
};

it("returns to the quiz home from a report link, with the home title and the focus on its heading, unless a modifier key is held", (test) => {
	let initialScores = 0;
	const { listeners, heading, world, scrolls, document } = bindSession(test, {
		flight: {
			showInitialScore() {
				initialScores++;
			},
		},
	});
	applySitting({ phase: "report" });
	const click = (modifiers) => {
		const event = { ...modifiers, prevented: false };
		event.preventDefault = () => {
			event.prevented = true;
		};
		listeners.link(event);
		return event;
	};

	assert.equal(click({ ctrlKey: true }).prevented, false);
	assert.equal(world.dataset.state, "report");
	assert.equal(sittingState.sitting.phase, "report");

	assert.equal(click({}).prevented, true);
	assert.equal(world.dataset.state, "home");
	assert.equal(sittingState.sitting, null);
	assert.equal(initialScores, 1);
	assert.equal(document.title, "Cloud Balloon");
	assert.deepEqual(scrolls, [{ top: 0 }]);
	assert.deepEqual(heading.focused, { preventScroll: true });
});

it("watches the tab's visibility for the clock and hands a request for more questions to the starter of the next sitting", (test) => {
	const begun = [];
	const { listeners } = bindSession(test, {
		begin: (length) => begun.push(length),
	});

	assert.equal(
		listeners.document.find(([type]) => type === "visibilitychange")?.[1],
		applyClockVisibility,
	);

	applySittingTransition({
		state: { phase: "report" },
		events: [{ type: "againAsked", questionCount: 40 }],
	});
	assert.deepEqual(begun, [40]);
});

it("every unknown event fails by name and both start events have explicit handling", () => {
	const { context } = feature();
	const fire = (type) =>
		context.applySittingTransition({
			state: { phase: "report" },
			events: [{ type }],
		});
	for (const type of ["started", "retryStarted"])
		assert.doesNotThrow(() => fire(type));
	assert.throws(() => fire("newQuizEvent"), new RegExp(NEW_QUIZ_EVENT_PATTERN));
});

it("a removed and reselected choice leaves the other choice selected before Confirm", () => {
	const { context } = feature();
	const paired = question("pair");
	paired.choices[0].is_right = true;
	const initial = buildSittingOpening({
		sittingId: "visit",
		scope: "A",
		questions: [paired],
		choiceOrders: { pair: ["a", "b", "c"] },
		at: 0,
		rules,
		signalAt: resolveCountdownSignal,
	}).state;
	const confirm = {
		setAttribute(name, value) {
			this[name] = value;
		},
	};
	const choices = ["a", "c"].map((choice) => ({
		dataset: { choice },
		classList: { toggle: () => undefined },
		setAttribute(name, value) {
			this[name] = value;
		},
	}));
	Object.assign(context, {
		controls: buildQuestionControls,
		readQuizElement: () => confirm,
		listQuizElements: () => choices,
	});
	context.sittingState.liveCard = {
		querySelector: () => confirm,
		querySelectorAll: () => choices,
	};
	let state = initial;
	for (const [choice, expected] of [
		["a", ["true", "false"]],
		["c", ["true", "true"]],
		["a", ["false", "true"]],
		["a", ["true", "true"]],
	]) {
		const transition = applySittingInput(state, {
			type: "pick",
			choice,
			id: "pair",
			sittingId: "visit",
			round: 1,
			at: 0,
		});
		context.applySittingTransition(transition);
		assert.deepEqual(
			choices.map((button) => button["aria-checked"]),
			expected,
		);
		assert.equal(transition.state.phase, "question");
		state = transition.state;
	}
	assert.equal(confirm["aria-disabled"], "false");
	assert.deepEqual(state.results, {});
});

it("the quiet answer consumer leaves an existing live history in place", () => {
	const { context } = feature();
	const storeKey = "cloudballoon.answered.A";
	const liveRecord = JSON.stringify({
		v: 2,
		fingerprint: "fixture",
		ids: ["one", "two"],
	});
	const store = storeOf({ [storeKey]: liveRecord });
	const areas = { A: ["one", "two"] };
	const areaHistory = () => answers({ store, areas, fingerprint: "fixture" });
	context.answerHistory = areaHistory();
	context.onVerdict = () => undefined;
	const initial = openReviewQuestion();
	const answered = applySittingInput(initial, {
		type: "pick",
		choice: "c",
		id: "one",
		sittingId: "review",
		round: 1,
		at: 0,
	});
	assert.equal(answered.state.results.one.outcome, "right");

	context.applySittingTransition(answered, true);
	assert.equal(store.getItem(storeKey), liveRecord);
	assert.deepEqual(areaHistory().readAnsweredIds("A"), ["one", "two"]);

	context.applySittingTransition(answered);
	assert.deepEqual(areaHistory().readAnsweredIds("A"), ["two", "one"]);
});

it("a wrong live verdict leaves the correct-answer history unchanged", () => {
	const { context } = feature();
	const store = storeOf({});
	const history = () =>
		answers({ store, areas: { A: ["one", "two"] }, fingerprint: "fixture" });
	context.answerHistory = history();
	context.onVerdict = () => undefined;
	const wrong = applySittingInput(openReviewQuestion(), {
		type: "pick",
		choice: "a",
		id: "one",
		sittingId: "review",
		round: 1,
		at: 0,
	});
	assert.equal(wrong.state.results.one.outcome, "wrong");
	context.applySittingTransition(wrong);
	assert.deepEqual(history().readAnsweredIds("A"), []);
	const right = applySittingInput(openReviewQuestion(), {
		type: "pick",
		choice: "c",
		id: "one",
		sittingId: "review",
		round: 1,
		at: 0,
	});
	assert.equal(right.state.results.one.outcome, "right");
	context.applySittingTransition(right);
	assert.deepEqual(history().readAnsweredIds("A"), ["one"]);
});

it("the choice click handler ignores selected text and records one verdict on a plain click", () => {
	const { context, element } = feature();
	const initial = openReviewQuestion();
	const verdicts = [];
	const text = {};
	let selectedText = "selected words";
	Object.assign(element, {
		classList: { add: () => undefined, remove: () => undefined },
		dataset: {},
		remove: () => undefined,
		cloneNode() {
			return this;
		},
		addEventListener(type, listener) {
			this[type] = listener;
		},
	});
	Object.assign(context, {
		initial,
		controls: buildQuestionControls,
		step: applySittingInput,
		verdicts,
		performance: { now: () => 0 },
		buildQuestionView,
		renderChoiceFace,
		startAnswerClock: () => undefined,
		world: { dataset: {}, classList: { remove: () => undefined } },
	});
	context.window.getSelection = () => ({
		anchorNode: text,
		toString: () => selectedText,
	});
	context.sittingState.sitting = initial;
	context.onVerdict = (event) => verdicts.push(event);
	context.showQuestion(true);
	const choice = {
		matches: (selector) => selector === context.CHOICE,
		contains: (node) => node === text,
		dataset: { choice: "a" },
	};
	const click = () =>
		element.click({ target: { closest: () => choice }, detail: 1 });

	click();
	assert.deepEqual(verdicts, []);

	selectedText = "";
	click();
	click();
	assert.equal(verdicts.length, 1);
	assert.equal(verdicts[0].outcome, "wrong");
	assert.deepEqual(Array.from(verdicts[0].pickedIds), ["a"]);
});

it("only the expiry cue plays the terminal horn", () => {
	const { context } = feature();
	const played = [];
	context.sound = { play: (name) => played.push(name) };
	context.onVerdict = () => undefined;
	context.applySittingTransition({
		state: { phase: "verdict" },
		events: [{ type: "answered", right: false }, { type: "verdict" }],
	});
	assert.deepEqual(played, []);
	context.applySittingTransition({
		state: { phase: "verdict" },
		events: [{ type: "timeUp" }, { type: "verdict" }],
	});
	context.applySittingTransition({ state: { phase: "verdict" }, events: [] });
	assert.deepEqual(played, ["late"]);
});
