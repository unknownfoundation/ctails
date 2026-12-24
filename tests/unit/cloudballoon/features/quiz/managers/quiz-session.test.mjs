// Exercise the verdict and event handler with their page, clock and sound effects held still.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { feature } from "../../../../../support/cloudballoon/features/quiz/managers/quiz-session-fixture.mjs";
import { buildQuestionView } from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { renderChoiceFace } from "../../../../../../src/shared/controls/render-choice-face.mjs";
import {
	buildQuestionControls,
	buildSittingOpening,
	applySittingInput,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import { buildAnswerHistory as answers } from "../../../../../../src/cloudballoon/adapters/answer-history.mjs";
import {
	question,
	rules,
	resolveCountdownSignal,
	storeOf,
} from "../../../../../support/cloudballoon/fixtures.mjs";

describe("question adapter", () => {
	it("every unknown event fails by name and both start events have explicit handling", () => {
		const { context } = feature();
		const fire = (type) =>
			context.applySittingTransition({ state: null, events: [{ type }] });
		for (const type of ["started", "retryStarted"])
			assert.doesNotThrow(() => fire(type));
		assert.throws(() => fire("newQuizEvent"), /newQuizEvent/);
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
			classList: { toggle() {} },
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
		context.onVerdict = () => {};
		const initial = buildSittingOpening({
			sittingId: "review",
			scope: "A",
			questions: [question("one")],
			choiceOrders: { one: ["a", "b", "c"] },
			at: 0,
			rules,
			signalAt: resolveCountdownSignal,
		}).state;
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

	it("the choice click handler ignores selected text and records one verdict on a plain click", () => {
		const { context, element } = feature();
		const initial = buildSittingOpening({
			sittingId: "review",
			scope: "A",
			questions: [question("one")],
			choiceOrders: { one: ["a", "b", "c"] },
			at: 0,
			rules,
			signalAt: resolveCountdownSignal,
		}).state;
		const verdicts = [];
		const text = {};
		let selectedText = "selected words";
		Object.assign(element, {
			classList: { add() {}, remove() {} },
			dataset: {},
			remove() {},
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
			getSelection: () => ({ anchorNode: text, toString: () => selectedText }),
			buildQuestionView,
			renderChoiceFace,
			startAnswerClock() {},
			world: { dataset: {}, classList: { remove() {} } },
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
		context.onVerdict = () => {};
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
});
