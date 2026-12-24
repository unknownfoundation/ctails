// Sitting transitions driven through ordered events.

import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionPool } from "../../../src/cloudballoon/build/content/quiz/question-pool.mjs";
import {
	areaFiles,
	catalogueRecord,
} from "../../../src/cloudballoon/build/content/read-quiz-data.mjs";
import quizRules from "../../../src/cloudballoon/features/quiz/config/quiz-rules.mjs";
import { drawQuestions } from "../../../src/cloudballoon/features/quiz/engine/draw-questions.mjs";
import { buildClockSetup } from "../../../src/cloudballoon/features/quiz/engine/quiz-setup.mjs";
import {
	buildSittingOpening as buildOpening,
	buildQuestionControls,
	applySittingInput as step,
} from "../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	pool,
	question,
	rules,
} from "../../fixtures/cloudballoon/quiz-fixtures.mjs";

import {
	act,
	open,
	orders,
	subject,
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
		{ type: "againAsked", scope: "A", questionCount: 2 },
	]);
	const fresh = open(buildOpening, 2, { sittingId: "fresh" }).state;
	assert.equal(fresh.height, 0);
	assert.deepEqual(fresh.results, {});
	const { answerHistoryOf: answers } = await import(
		"../../fixtures/cloudballoon/quiz-fixtures.mjs"
	);
	const { storeOf } = await import(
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
			random: buildSeededRandom(0),
			previous: [],
			areas: [area],
			scope: "A",
			length: 1,
			histories: { A: history.readAnsweredIds("A") },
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

it("The report counts original questions and replaces a missed result on retry", async () => {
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
	assert.deepEqual(
		report(s).missed.map(({ id }) => id),
		["single"],
	);
	assert.equal(report(s).questionCount, 3);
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
	assert.equal(report(s).questionCount, 3);
	assert.equal(report(s).right, 3);
	assert.deepEqual(report(s).missed, []);
});

it("Replaying the same inputs gives the same events with sound on or off", () => {
	const replay = (sound) => {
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
	};
	const events = replay("off");
	assert.deepEqual(events, replay("on"));
	assert.deepEqual(
		events.map((e) => e.type),
		["started", "questionOpened", "answered", "verdict", "ended"],
	);
});

const finishMissedRound = (opening, outcome) => {
	let state = opening;
	const ids = [...opening.order];
	for (const [index, id] of ids.entries()) {
		const {
			question: current,
			required,
			endsRound,
		} = buildQuestionControls(state);
		assert.equal(current.id, id);
		assert.equal(endsRound, index === ids.length - 1);
		if (outcome === "late") {
			state = act({
				currentStep: step,
				state,
				type: "tick",
				changes: { at: state.lastAt + state.remainingMs },
			}).state;
		} else {
			const wrong = current.choices.find((choice) => !choice.is_right).id;
			state = act({
				currentStep: step,
				state,
				type: "pick",
				changes: { choice: wrong },
			}).state;
			if (required > 1) {
				const other = current.choices.find((choice) => choice.id !== wrong).id;
				state = act({
					currentStep: step,
					state,
					type: "pick",
					changes: { choice: other },
				}).state;
				state = act({ currentStep: step, state, type: "confirm" }).state;
			}
		}
		assert.equal(state.phase, "verdict");
		assert.equal(state.results[id].outcome, outcome);
		const next = act({ currentStep: step, state, type: "next" });
		state = next.state;
		if (endsRound) {
			const [report] = next.events;
			assert.equal(report.type, "ended");
			assert.equal(report.questionCount, ids.length);
			assert.equal(report.right, 0);
			assert.equal(report.missed.length, ids.length);
			assert.equal(report.timed.length, outcome === "late" ? ids.length : 0);
		}
	}
	assert.equal(state.phase, "report");
	assert.equal(state.index, ids.length);
	return state;
};

const playMissedScope = ({ offered, scope, length, outcome }) => {
	const selected = drawQuestions({
		areas: Object.values(offered.parts),
		areaOrder: offered.offeredAreas,
		scope,
		length,
		random: buildSeededRandom(0),
		previous: [],
		histories: {},
	});
	assert.equal(selected.questions.length, length);
	assert.equal(new Set(selected.questions.map(({ id }) => id)).size, length);
	const started = open(buildOpening, length, {
		scope,
		rules: quizRules,
		...selected,
	}).state;
	const report = finishMissedRound(started, outcome);
	const retry = act({
		currentStep: step,
		state: report,
		type: "retry",
		changes: { choiceOrders: orders(selected.questions) },
	}).state;
	assert.deepEqual(new Set(retry.order), new Set(started.order));
	assert.equal(retry.round, 2);
	finishMissedRound(retry, outcome);
};

for (const outcome of ["wrong", "late"]) {
	it(`every offered catalogue scope and its retry finish when every answer is ${outcome}`, () => {
		const offered = buildQuestionPool({
			catalogue: catalogueRecord,
			areaFiles,
		});
		for (const { id, questionCount } of offered.quizzes) {
			const { length } = buildClockSetup({
				total: questionCount,
				rules: quizRules,
				preference: 60,
				seconds: 120,
			});
			assert.equal(
				length,
				questionCount < 20
					? questionCount
					: Math.floor(Math.min(questionCount, 60) / 20) * 20,
			);
			playMissedScope({ offered, scope: id, length, outcome });
		}
	});

	it(`one-question and mixed-area sittings and their retries finish when every answer is ${outcome}`, () => {
		const short = pool("short", 1);
		short.questions[0].choices[0].is_right = true;
		const long = pool("long", 39);
		const empty = pool("empty", 0);
		const offered = buildQuestionPool({
			catalogue: {
				quizzes: ["all", "short", "long", "empty"].map((id) => ({ id })),
			},
			areaFiles: [short, long, empty],
		});
		assert.deepEqual(
			offered.quizzes.map(({ id, questionCount }) => [id, questionCount]),
			[
				["all", 40],
				["short", 1],
				["long", 39],
			],
		);
		for (const [scope, total, expected] of [
			["short", 1, 1],
			["long", 39, 20],
			["all", 40, 40],
		]) {
			const { length } = buildClockSetup({
				total,
				rules: quizRules,
				preference: 60,
				seconds: 120,
			});
			assert.equal(length, expected);
			playMissedScope({ offered, scope, length, outcome });
		}
	});
}
