// Sitting transitions and ordered events from tagged player and clock inputs.

import assert from "node:assert/strict";
import { it } from "node:test";
import quizRules from "../../../../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import {
	act,
	open,
	orders,
	pair,
	subject,
	types,
} from "../../../../../fixtures/cloudballoon/sitting-fixture.mjs";
import { registerSittingChoiceCases } from "./register-sitting-choice-cases.mjs";
import { registerSittingExpiryCases } from "./register-sitting-expiry-cases.mjs";
import { registerSittingResolutionCases } from "./register-sitting-resolution-cases.mjs";

const TIME_PATTERN = /time/i;

const CHOICE_ORDER_PATTERN = /choice order.*q/;

const DISTINCT_QUESTIONS_PATTERN = /distinct questions/;

registerSittingChoiceCases({
	timePattern: TIME_PATTERN,
	choiceOrderPattern: CHOICE_ORDER_PATTERN,
	distinctQuestionsPattern: DISTINCT_QUESTIONS_PATTERN,
});

registerSittingResolutionCases();

it("Only visible question time is charged, including the instant a tab hides", async () => {
	const {
		buildSittingOpening,
		applySittingInput: currentStep,
		buildQuestionControls: controls,
	} = await subject();
	let state = open(buildSittingOpening, 2).state;
	assert.equal(controls(state).endsRound, false);
	assert.equal(controls(state).nextWord, "question.next");
	assert.equal(controls(state).position, 1);
	assert.equal(controls(state).secondsLeft, 30);
	state = act({
		currentStep,
		state,
		type: "visibility",
		changes: {
			visible: false,
			at: 2400.125,
		},
	}).state;
	assert.equal(state.remainingMs, 27599.875);
	state = act({
		currentStep,
		state,
		type: "visibility",
		changes: {
			visible: true,
			at: 3602400.125,
		},
	}).state;
	state = act({
		currentStep,
		state,
		type: "pick",
		changes: { choice: "c", at: 3603000 },
	}).state;
	assert.equal(state.remainingMs, 27000);
	const second = act({
		currentStep,
		state,
		type: "next",
		changes: { at: 7203000 },
	});
	assert.deepEqual(types(second), ["questionOpened"]);
	state = second.state;
	assert.equal(controls(state).endsRound, true);
	assert.equal(controls(state).nextWord, "question.toEnd");
	assert.equal(controls(state).position, 2);
	assert.equal(controls({ ...state, remainingMs: 1000.5 }).secondsLeft, 2);
	assert.equal(state.remainingMs, 30000);
	assert.equal(state.lastAt, 7203000);
	state = act({
		currentStep,
		state,
		type: "tick",
		changes: { at: 7203000.25 },
	}).state;
	assert.equal(state.remainingMs, 29999.75);
	state = act({
		currentStep,
		state,
		type: "tick",
		changes: { at: 7500000 },
	}).state;
	assert.deepEqual(state.signalsSent, ["10"]);
});

it("hiding before two warnings preserves active time and each warning crosses once after return", async () => {
	const { buildSittingOpening, applySittingInput: currentStep } =
		await subject();
	const initial = open(buildSittingOpening, 1, { seconds: 60 }).state;
	const hidden = act({
		currentStep,
		state: initial,
		type: "visibility",
		changes: {
			visible: false,
			at: 29999,
		},
	});
	const behind = act({
		currentStep,
		state: hidden.state,
		type: "tick",
		changes: { at: 90000 },
	});
	const shown = act({
		currentStep,
		state: behind.state,
		type: "visibility",
		changes: {
			visible: true,
			at: 120000,
		},
	});
	assert.deepEqual(
		[hidden, behind, shown].map((result) => result.state.remainingMs),
		[30001, 30001, 30001],
	);
	assert.deepEqual(
		[hidden, behind, shown].flatMap((result) => result.events),
		[],
	);

	let state = shown.state;
	for (const [at, remainingMs, signals] of [
		[120001, 30000, ["30"]],
		[120002, 29999, []],
		[140000, 10001, []],
		[140001, 10000, ["10"]],
		[140002, 9999, []],
	]) {
		const result = act({ currentStep, state, type: "tick", changes: { at } });
		assert.equal(result.state.remainingMs, remainingMs);
		assert.deepEqual(
			result.events.map((event) => event.signalId),
			signals,
		);
		state = result.state;
	}
	assert.deepEqual(state.signalsSent, ["30", "10"]);
});

for (const [
	title,
	confirmAt,
	tickAt,
	inputs,
	outcome,
	scored,
	pickedIds,
	events,
] of [
	[
		"Confirm just before zero wins before the expiry tick",
		29999,
		30000,
		["confirm", "tick"],
		"right",
		1,
		["a", "c"],
		["answered", "verdict"],
	],
	[
		"an expiry tick delivered first wins over an earlier Confirm",
		29999,
		30000,
		["tick", "confirm"],
		"late",
		0,
		[],
		["timeUp", "verdict"],
	],
	[
		"Confirm stays on time when it precedes the tick at the same active instant",
		29999,
		29999,
		["confirm", "tick"],
		"right",
		1,
		["a", "c"],
		["answered", "verdict"],
	],
	[
		"Confirm stays on time when it follows the tick at the same active instant",
		29999,
		29999,
		["tick", "confirm"],
		"right",
		1,
		["a", "c"],
		["answered", "verdict"],
	],
	[
		"at zero the clock expires when Confirm arrives first",
		30000,
		30000,
		["confirm", "tick"],
		"late",
		0,
		[],
		["timeUp", "verdict"],
	],
	[
		"at zero the clock expires when the tick arrives first",
		30000,
		30000,
		["tick", "confirm"],
		"late",
		0,
		[],
		["timeUp", "verdict"],
	],
]) {
	it(`${title} and the terminal result occurs once`, async () => {
		const { buildSittingOpening, applySittingInput: currentStep } =
			await subject();
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		const currentQuestion = pair();
		const initial = open(buildSittingOpening, 1, {
			questions: [currentQuestion],
			choiceOrders: orders([currentQuestion]),
		}).state;
		const firstPick = act({
			currentStep,
			state: initial,
			type: "pick",
			changes: { choice: "a" },
		}).state;
		const secondPick = act({
			currentStep,
			state: firstPick,
			type: "pick",
			changes: { choice: "c" },
		}).state;
		const ready = act({
			currentStep,
			state: secondPick,
			type: "tick",
			changes: { at: 29998 },
		}).state;
		const at = { confirm: confirmAt, tick: tickAt };
		const first = act({
			currentStep,
			state: ready,
			type: inputs[0],
			changes: { at: at[inputs[0]] },
		});
		const second = act({
			currentStep,
			state: first.state,
			type: inputs[1],
			changes: { at: at[inputs[1]] },
		});
		assert.deepEqual([...types(first), ...types(second)], events);
		const laterExpiry = act({
			currentStep,
			state: second.state,
			type: "tick",
			changes: { at: 30000 },
		});
		const laterPick = act({
			currentStep,
			state: laterExpiry.state,
			type: "pick",
			changes: {
				choice: "a",
				at: 30000,
			},
		});
		assert.deepEqual(laterExpiry.events, []);
		assert.deepEqual(laterPick.events, []);
		assert.deepEqual(laterPick.state.results, {
			two: { outcome, pickedIds },
		});
		assert.equal(laterPick.state.height, scored);
		assert.equal(report(laterPick.state).right, scored);
	});
}

it("Start and Next while hidden open a paused question", async () => {
	const { buildSittingOpening, applySittingInput: currentStep } =
		await subject();
	const hidden = open(buildSittingOpening, 2, { visible: false }).state;
	assert.equal(hidden.isRunning, false);
	const verdict = act({
		currentStep,
		state: hidden,
		type: "pick",
		changes: { choice: "c", at: 100 },
	}).state;
	const next = act({
		currentStep,
		state: verdict,
		type: "next",
		changes: { at: 500 },
	}).state;
	assert.equal(next.isRunning, false);
	assert.equal(
		act({ currentStep, state: next, type: "tick", changes: { at: 1000000 } })
			.state.remainingMs,
		30000,
	);
});

it("An older instant cannot rewind the clock", async () => {
	const { buildSittingOpening, applySittingInput: currentStep } =
		await subject();
	const state = open(buildSittingOpening, 2, { at: 20 }).state;
	const verdict = act({
		currentStep,
		state,
		type: "pick",
		changes: { choice: "a", at: 30 },
	}).state;
	const last = act({
		currentStep,
		state: verdict,
		type: "next",
		changes: { at: 40 },
	}).state;
	const finalVerdict = act({
		currentStep,
		state: last,
		type: "pick",
		changes: { choice: "c", at: 45 },
	}).state;
	const ended = act({
		currentStep,
		state: finalVerdict,
		type: "next",
		changes: { at: 50 },
	}).state;
	assert.equal(ended.phase, "report");
	assert.equal(ended.round, 1);
	assert.equal(
		act({
			currentStep,
			state: ended,
			type: "retry",
			changes: { at: 49.5, choiceOrders: ended.choiceOrders },
		}).state.lastAt,
		50,
	);
	assert.equal(
		act({
			currentStep,
			state,
			type: "tick",
			changes: { sittingId: "old", at: undefined },
		}).state,
		state,
	);
	const resumed = act({
		currentStep,
		state: verdict,
		type: "next",
		changes: { at: 29.5 },
	}).state;
	assert.equal(resumed.lastAt, 30);
	const older = act({
		currentStep,
		state: resumed,
		type: "tick",
		changes: { at: 29.5 },
	}).state;
	assert.equal(older.remainingMs, 30000);
	assert.equal(
		act({ currentStep, state: older, type: "tick", changes: { at: 31 } }).state
			.remainingMs,
		29999,
	);
	const hidden = act({
		currentStep,
		state: older,
		type: "visibility",
		changes: {
			visible: false,
			at: 32,
		},
	}).state;
	const shown = act({
		currentStep,
		state: hidden,
		type: "visibility",
		changes: {
			visible: true,
			at: 31,
		},
	}).state;
	assert.equal(shown.lastAt, 32);
	assert.equal(verdict.isRunning, false);
	assert.equal(verdict.remainingMs, 29990);
});

registerSittingExpiryCases();

it("a published quiz stops a miss at the ground and loses exactly one step after a right answer", async () => {
	const { buildSittingOpening, applySittingInput: currentStep } =
		await subject();
	let state = open(buildSittingOpening, 3, {
		rules: quizRules,
		visible: true,
	}).state;
	for (const [choice, expectedHeight, expectedOutcome] of [
		["a", 0, "wrong"],
		["c", 1, "right"],
		["a", 0, "wrong"],
	]) {
		state = act({
			currentStep,
			state,
			type: "pick",
			changes: { choice },
		}).state;
		assert.equal(state.height, expectedHeight);
		assert.equal(
			state.results[state.order[state.index]].outcome,
			expectedOutcome,
		);
		state = act({ currentStep, state, type: "next" }).state;
	}
});
