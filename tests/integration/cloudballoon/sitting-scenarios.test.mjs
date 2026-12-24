// Sitting transitions driven through ordered events.
import { it } from "node:test";
import assert from "node:assert/strict";
import { question, rules } from "../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	buildSittingOpening as buildOpening,
	applySittingInput as step,
} from "../../../src/cloudballoon/features/quiz/engine/sitting.mjs";

import {
	subject,
	orders,
	open,
	act,
	types,
} from "../../fixtures/cloudballoon/sitting-fixture.mjs";

const answerAndAdvance = (opening, choices) => {
	let state = opening;
	for (const choice of choices) {
		state = act({
			currentStep: step,
			state,
			type: "pick",
			changes: { choice },
		}).state;
		state = act({ currentStep: step, state, type: "next" }).state;
	}
	return state;
};

it("Only the question that expires is late, Next opens a full clock, and Retry keeps the chosen time", async () => {
	const { buildQuestionControls: controls } = await subject();
	const { buildSittingReport: report } = await import(
		"../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
	);
	let state = open(buildOpening, 3, { seconds: 60 }).state;
	state = act({
		currentStep: step,
		state,
		type: "pick",
		changes: { choice: "c" },
	}).state;
	state = act({ currentStep: step, state, type: "next" }).state;
	state = act({
		currentStep: step,
		state,
		type: "tick",
		changes: { at: 60000 },
	}).state;
	assert.equal(state.height, 0);
	assert.equal(controls(state).endsRound, false);
	state = act({
		currentStep: step,
		state,
		type: "next",
		changes: { at: 67000 },
	}).state;
	assert.equal(state.remainingMs, 60000);
	assert.deepEqual(state.signalsSent, []);
	state = act({
		currentStep: step,
		state,
		type: "pick",
		changes: { choice: "c" },
	}).state;
	state = act({ currentStep: step, state, type: "next" }).state;
	assert.equal(state.phase, "report");
	assert.equal(report(state).right, 2);
	assert.deepEqual(report(state).timed, ["q1"]);
	const retry = act({
		currentStep: step,
		state,
		type: "retry",
		changes: {
			choiceOrders: state.choiceOrders,
		},
	});
	assert.deepEqual(retry.state.order, ["q1"]);
	assert.equal(retry.state.remainingMs, 60000);
});

it("A sitting opened with no time given runs each question on the time a new visit starts with", () => {
	const NEW_VISIT_SECONDS = 120;
	const started = open(buildOpening, 2, {
		rules: { ...rules, time: { ...rules.time, chosen: NEW_VISIT_SECONDS } },
	});
	assert.equal(started.events[0].durationMs, NEW_VISIT_SECONDS * 1000);
	assert.equal(started.state.remainingMs, NEW_VISIT_SECONDS * 1000);
});

it("A question runs on the time the visitor set: an extend input at ten seconds left adds nothing and says nothing", async () => {
	const state = open(buildOpening, 2).state;
	const TEN_SECONDS_LEFT_AT = 20000;
	const result = act({
		currentStep: step,
		state,
		type: "extend",
		changes: { at: TEN_SECONDS_LEFT_AT },
	});
	assert.deepEqual(types(result), ["timeSignal"]);
	assert.equal(result.state.remainingMs, 10000);
	const { readSittingDuration } = await subject();
	assert.equal(readSittingDuration(result.state), 30000);
});

it("Retry carries earned rights and height, and summit Retry is inert", async () => {
	const { buildSittingReport: report } = await import(
		"../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
	);
	let s = open(buildOpening, 4).state;
	s = answerAndAdvance(s, ["c", "a", "c"]);
	s = act({
		currentStep: step,
		state: s,
		type: "tick",
		changes: { at: 30000 },
	}).state;
	s = act({ currentStep: step, state: s, type: "next" }).state;
	const choiceOrders = { q1: ["c", "b", "a"], q3: ["b", "a", "c"] };
	let retry = act({
		currentStep: step,
		state: s,
		type: "retry",
		changes: { choiceOrders, at: 400000 },
	});
	assert.deepEqual(retry.events, [
		{
			type: "retryStarted",
			missedIds: ["q1", "q3"],
			durationMs: 30000,
		},
		{
			type: "questionOpened",
			id: "q1",
			position: 1,
			roundLength: 2,
			choiceOrder: choiceOrders.q1,
		},
	]);
	s = retry.state;
	assert.equal(s.height, 0);
	assert.equal(report(s).right, 2);
	assert.equal(s.round, 2);
	assert.deepEqual(s.signalsSent, []);
	assert.equal(s.remainingMs, 30000);
	assert.equal(
		act({ currentStep: step, state: s, type: "next" }).events.length,
		0,
	);
	for (let i = 0; i < 2; i++) {
		s = act({
			currentStep: step,
			state: s,
			type: "pick",
			changes: { choice: "c" },
		}).state;
		s = act({ currentStep: step, state: s, type: "next" }).state;
	}
	assert.equal(report(s).right, 4);
	assert.equal(report(s).summit, true);
	assert.equal(report(s).height, 2);
	retry = act({ currentStep: step, state: s, type: "retry" });
	assert.equal(retry.state, s);
	assert.deepEqual(retry.events, []);
});

it("Again requests the original scope and length, Continue preserves play and Leave discards it", async () => {
	let s = open(buildOpening, 2).state;
	assert.deepEqual(
		act({ currentStep: step, state: s, type: "continue", changes: { at: 2 } })
			.events,
		[],
	);
	assert.equal(
		act({ currentStep: step, state: s, type: "continue", changes: { at: 2 } })
			.state.remainingMs,
		29998,
	);
	assert.deepEqual(
		act({
			currentStep: step,
			state: s,
			type: "leave",
			changes: { destination: "home" },
		}),
		{
			state: null,
			events: [{ type: "left", destination: "home" }],
		},
	);
	s = answerAndAdvance(s, ["a", "c"]);
	s = act({
		currentStep: step,
		state: s,
		type: "retry",
		changes: { choiceOrders: orders([s.questions[0]]) },
	}).state;
	s = act({
		currentStep: step,
		state: s,
		type: "pick",
		changes: { choice: "a" },
	}).state;
	s = act({ currentStep: step, state: s, type: "next" }).state;
	assert.deepEqual(act({ currentStep: step, state: s, type: "again" }).events, [
		{ type: "againAsked", scope: "A", n: 2 },
	]);
	const fresh = open(buildOpening, 2, { sittingId: "fresh" }).state;
	assert.equal(fresh.height, 0);
	assert.deepEqual(fresh.results, {});
	const { buildAnswerHistory: answers } = await import(
		"../../../src/cloudballoon/adapters/answer-history.mjs"
	);
	const { drawQuestions } = await import(
		"../../../src/cloudballoon/features/quiz/engine/draw-questions.mjs"
	);
	const { storeOf, pool } = await import(
		"../../fixtures/cloudballoon/quiz-fixtures.mjs"
	);
	const area = pool("A", 2),
		areas = { A: area.questions.map((q) => q.id) },
		store = storeOf();
	const history = answers({
		fingerprint: "fixture",
		areas,
		rows: ["A"],
		store,
	});
	const draw = () =>
		drawQuestions({
			seeded: buildSeededRandom,
			areas: [area],
			scope: "A",
			length: 1,
			histories: { A: history.readAnsweredIds("A") },
			seed: 0,
		});
	const initial = draw();
	const playing = open(buildOpening, 1, initial).state;
	const [event] = act({
		currentStep: step,
		state: playing,
		type: "pick",
		changes: { choice: "c" },
	}).events;
	history.saveAnsweredId(event.area, event.id);
	assert.deepEqual(
		answers({
			fingerprint: "fixture",
			areas,
			rows: ["A"],
			store,
		}).readAnsweredIds("A"),
		[event.id],
	);
	assert.notEqual(draw().questions[0].id, event.id);
});

it("Each distinct service counts its original questions and current rights", async () => {
	const { buildSittingReport: report } = await import(
		"../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
	);
	const questions = [
		question("both", { services: ["A", "B", "B"] }),
		question("single", { services: ["B"] }),
		question("term", { services: [] }),
	];
	let s = open(buildOpening, 3, {
		questions,
		choiceOrders: orders(questions),
	}).state;
	s = answerAndAdvance(s, ["c", "a", "c"]);
	assert.deepEqual(report(s).byService, {
		A: { right: 1, n: 1 },
		B: { right: 1, n: 2 },
	});
	assert.equal(report(s).n, 3);
	assert.equal(report(s).right, 2);
	s = act({
		currentStep: step,
		state: s,
		type: "retry",
		changes: { choiceOrders: orders([questions[1]]) },
	}).state;
	s = act({
		currentStep: step,
		state: s,
		type: "pick",
		changes: { choice: "c" },
	}).state;
	assert.deepEqual(report(s).byService.B, { right: 2, n: 2 });
});

it("Replaying the same inputs gives the same events with sound on or off", () => {
	function replay(sound) {
		const options = {
			sound,
			store: new Proxy(
				{},
				{
					get() {
						throw Error("game touched persistence");
					},
				},
			),
		};
		const opened = open(buildOpening, 1, options),
			answered = act({
				currentStep: step,
				state: opened.state,
				type: "pick",
				changes: { choice: "c" },
			});
		return [
			...opened.events,
			...answered.events,
			...act({ currentStep: step, state: answered.state, type: "next" }).events,
		];
	}
	const events = replay("off");
	assert.deepEqual(events, replay("on"));
	assert.deepEqual(
		events.map((e) => e.type),
		["started", "questionOpened", "answered", "verdict", "ended"],
	);
});
