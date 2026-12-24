// Sitting transitions and ordered events from tagged player and clock inputs.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	question,
	rules,
	resolveCountdownSignal,
} from "../../../../../support/cloudballoon/fixtures.mjs";
import { buildSeededRandom } from "../../../../../../src/shared/adapters/build-seeded-random.mjs";
import {
	registerVisibilityCases,
	registerDeadlineCases,
	registerClockInstantCases,
} from "../../../../../support/cloudballoon/features/quiz/engine/sitting-clock-cases.mjs";
const subject = () =>
	import("../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs");
const orders = (questions) =>
	Object.fromEntries(questions.map((q) => [q.id, q.choices.map((c) => c.id)]));
function open(start, count, changes = {}) {
	const questions = Array.from({ length: count }, (_, i) => question("q" + i));
	return start({
		sittingId: "s",
		scope: "A",
		rules,
		signalAt: resolveCountdownSignal,
		questions,
		choiceOrders: orders(questions),
		at: 0,
		...changes,
	});
}
function act(step, state, type, changes = {}) {
	return step(state, {
		type,
		sittingId: state.sittingId,
		round: state.round,
		id: state.order[state.index],
		at: state.lastAt,
		...changes,
	});
}
const types = (result) => result.events.map((e) => e.type);
const pair = () => {
	const q = question("two");
	q.choices[0].is_right = true;
	return q;
};
async function pairedSitting() {
	const { start, applySittingInput: step } = await subject();
	const question = pair();
	const draw = { questions: [question], choiceOrders: orders([question]) };
	const begin = () => open(start, 1, draw).state;
	return { step, begin };
}
describe("The sitting", () => {
	it("Start opens a complete distinct draw with the supplied choice orders", async () => {
		const { start } = await subject();
		const result = open(start, 2);
		assert.deepEqual(result.events, [
			{
				type: "started",
				scope: "A",
				n: 2,
				ids: ["q0", "q1"],
				durationMs: 30000,
			},
			{
				type: "questionOpened",
				id: "q0",
				position: 1,
				roundLength: 2,
				choiceOrder: ["a", "b", "c"],
			},
		]);
		assert.equal(result.state.index, 0);
		assert.equal(result.state.height, 0);
		const { applySittingInput: _step } = await subject();
		const twenty = open(start, 20, { seconds: 120 });
		assert.equal(twenty.events[0].durationMs, 120000);
		assert.throws(() => open(start, 1, { seconds: 15 }), /time/i);
		const { readSittingDuration } = await subject();
		assert.equal(readSittingDuration(result.state), 30000);
		assert.equal(result.state.round, 1);
		assert.ok(Object.isFrozen(result.state.questions[0].choices[0]));
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		const reserved = question("constructor");
		assert.deepEqual(
			report(
				open(start, 1, {
					questions: [reserved],
					choiceOrders: orders([reserved]),
				}).state,
			).missed,
			[],
		);
		const q = question("q");
		for (const choiceOrders of [
			{},
			{ q: "abc" },
			{ q: ["a", "b"] },
			{ q: ["a", "b", "c", "a"] },
			{ q: ["a", "a", "c"] },
			{ q: ["a", "b", "x"] },
		]) {
			assert.throws(
				() => open(start, 1, { questions: [q], choiceOrders }),
				/choice order.*q/,
			);
		}
		for (const questions of [[], [q, q]])
			assert.throws(() => open(start, 1, { questions }), /distinct questions/);
	});
	it("Picking one confirms immediately by ID and moves height once", async () => {
		const { start, applySittingInput: step } = await subject();
		for (const [choice, right] of [
			["c", true],
			["a", false],
		]) {
			const result = act(step, open(start, 1).state, "pick", { choice });
			assert.deepEqual(result.events, [
				{ type: "answered", area: "A", id: "q0", pickedIds: [choice], right },
				{
					type: "verdict",
					id: "q0",
					outcome: right ? "right" : "wrong",
					correctIds: ["c"],
					pickedIds: [choice],
					height: right ? 1 : 0,
				},
			]);
		}
	});
	it("Two picks toggle in order and Confirm requires exactly the right set", async () => {
		const { step, begin } = await pairedSitting();
		const pick = (s, choice) => act(step, s, "pick", { choice });
		let state = pick(begin(), "b").state;
		assert.deepEqual(pick(state, "b").state.picks, []);
		assert.deepEqual(types(act(step, state, "confirm")), []);
		state = pick(state, "a").state;
		assert.deepEqual(pick(state, "c").state.picks, ["b", "a"]);
		assert.deepEqual(types(pick(state, "c")), []);
		assert.deepEqual(
			act(step, state, "confirm").state.results.two.outcome,
			"wrong",
		);
		const one = pick(state, "b");
		assert.deepEqual(one.events, [
			{ type: "picksChanged", id: "two", orderedPicks: ["a"], required: 2 },
		]);
		assert.deepEqual(
			act(step, pick(one.state, "c").state, "confirm").state.results.two
				.outcome,
			"right",
		);
		assert.deepEqual(
			act(step, pick(pick(begin(), "c").state, "a").state, "confirm").state
				.results.two.outcome,
			"right",
		);
	});
	it("Every resolution clamps height and corrections count once per original ID", async () => {
		const { start, applySittingInput: step } = await subject();
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		let state = open(start, 4).state;
		const heights = [];
		for (const choice of ["a", "c", "c", "a"]) {
			state = act(step, state, "pick", { choice }).state;
			heights.push(state.height);
			state = act(step, state, "next").state;
		}
		assert.deepEqual(heights, [0, 1, 2, 1]);
		assert.equal(report(state).right, 2);
		state = act(step, state, "retry", {
			choiceOrders: orders([state.questions[0], state.questions[3]]),
		}).state;
		for (const choice of ["c", "a"]) {
			state = act(step, state, "pick", { choice }).state;
			state = act(step, state, "next").state;
		}
		assert.equal(report(state).right, 3);
		assert.equal(report(state).n, 4);
		state = act(step, state, "retry", {
			choiceOrders: orders([state.questions[3]]),
		}).state;
		state = act(step, state, "pick", { choice: "c" }).state;
		assert.equal(report(state).right, 4);
		const largeStep = { ...rules, climb: { ...rules.climb, right: 9 } };
		assert.equal(
			act(step, open(start, 1, { rules: largeStep }).state, "pick", {
				choice: "c",
			}).state.height,
			1,
		);
	});
	it("Stale tags leave the clock untouched and locked controls emit nothing", async () => {
		const { start, applySittingInput: step } = await subject();
		const s = open(start, 1).state;
		for (const stale of [{ sittingId: "x" }, { round: 2 }, { id: "q2" }]) {
			const result = act(step, s, "tick", { at: 999999, ...stale });
			assert.equal(result.state, s);
			assert.deepEqual(result.events, []);
		}
		assert.deepEqual(
			act(step, s, "pick", { choice: "unknown", at: 1 }).events,
			[],
		);
		assert.equal(
			act(step, s, "pick", { choice: "c", id: undefined, at: 99 }).state,
			s,
		);
		assert.equal(
			act(step, s, "visibility", { id: "old", visible: false, at: 99 }).state,
			s,
		);
		assert.equal(
			act(step, s, "visibility", { id: undefined, visible: false, at: 99 })
				.state.visible,
			false,
		);
		const locked = act(step, s, "pick", { choice: "c" }).state;
		for (const type of ["pick", "confirm", "tick"])
			assert.deepEqual(
				act(step, locked, type, { choice: "a", at: 999999 }).events,
				[],
			);
		const end = act(step, locked, "next").state;
		assert.deepEqual(act(step, end, "tick", { at: 999999 }).events, []);
		const { buildQuestionControls: controls } = await subject();
		assert.equal(controls(end).required, 0);
	});
	registerVisibilityCases({ act, open, subject, types });

	registerDeadlineCases({ act, open, orders, pair, subject, types });
	registerClockInstantCases({ act, open, subject });
	it("Confirmed Leave after expiry follows the late verdict to its destination", async () => {
		const { start, applySittingInput: step } = await subject();
		for (const at of [30000, 300001]) {
			const result = act(step, open(start, 1).state, "leave", {
				destination: "home",
				at,
			});
			assert.deepEqual(types(result), [
				"timeSignal",
				"timeUp",
				"verdict",
				"left",
			]);
			assert.equal(result.events[2].outcome, "late");
			assert.deepEqual(result.events[3], { type: "left", destination: "home" });
			assert.equal(result.state, null);
		}
	});
	it("Expiry beats full or provisional picks at the deadline and emits one horn cue", async () => {
		const { step, begin } = await pairedSitting();
		const first = act(step, begin(), "pick", { choice: "c" }).state;
		const full = act(step, first, "pick", { choice: "a" }).state;
		assert.equal(
			act(step, full, "confirm", { at: 29999.99 }).state.results.two.outcome,
			"right",
		);
		assert.equal(
			act(step, first, "visibility", { visible: false, at: 30000 }).state
				.visible,
			false,
		);
		assert.equal(act(step, first, "tick", { at: 30000 }).state.visible, true);
		for (const state of [first, full]) {
			const result = act(step, state, "confirm", { at: 30000 });
			assert.deepEqual(types(result), ["timeSignal", "timeUp", "verdict"]);
			assert.deepEqual(result.state.results.two, {
				outcome: "late",
				pickedIds: [],
			});
			assert.deepEqual(result.state.picks, []);
			assert.deepEqual(
				act(step, result.state, "tick", { at: 300001 }).events,
				[],
			);
		}
	});
	it("Only the question that expires is late, Next opens a full clock, and Retry keeps the chosen time", async () => {
		const {
			start,
			applySittingInput: step,
			buildQuestionControls: controls,
		} = await subject();
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		let state = open(start, 3, { seconds: 60 }).state;
		state = act(step, state, "pick", { choice: "c" }).state;
		state = act(step, state, "next").state;
		state = act(step, state, "tick", { at: 60000 }).state;
		assert.equal(state.height, 0);
		assert.equal(controls(state).endsRound, false);
		state = act(step, state, "next", { at: 67000 }).state;
		assert.equal(state.remainingMs, 60000);
		assert.deepEqual(state.signalsSent, []);
		state = act(step, state, "pick", { choice: "c" }).state;
		state = act(step, state, "next").state;
		assert.equal(state.phase, "report");
		assert.equal(report(state).right, 2);
		assert.deepEqual(report(state).timed, ["q1"]);
		const retry = act(step, state, "retry", {
			choiceOrders: state.choiceOrders,
		});
		assert.deepEqual(retry.state.order, ["q1"]);
		assert.equal(retry.state.remainingMs, 60000);
	});
	it("A sitting opened with no time given runs each question on the time a new visit starts with", async () => {
		const { start } = await subject();
		const NEW_VISIT_SECONDS = 120;
		const started = open(start, 2, {
			rules: { ...rules, time: { ...rules.time, chosen: NEW_VISIT_SECONDS } },
		});
		assert.equal(started.events[0].durationMs, NEW_VISIT_SECONDS * 1000);
		assert.equal(started.state.remainingMs, NEW_VISIT_SECONDS * 1000);
	});
	it("A question runs on the time the visitor set: an extend input at ten seconds left adds nothing and says nothing", async () => {
		const { start, applySittingInput: step } = await subject();
		const state = open(start, 2).state;
		const TEN_SECONDS_LEFT_AT = 20000;
		const result = act(step, state, "extend", { at: TEN_SECONDS_LEFT_AT });
		assert.deepEqual(types(result), ["timeSignal"]);
		assert.equal(result.state.remainingMs, 10000);
		const { readSittingDuration } = await subject();
		assert.equal(readSittingDuration(result.state), 30000);
	});
	it("Retry carries earned rights and height, and summit Retry is inert", async () => {
		const { start, applySittingInput: step } = await subject();
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		let s = open(start, 4).state;
		for (const choice of ["c", "a", "c"]) {
			s = act(step, s, "pick", { choice }).state;
			s = act(step, s, "next").state;
		}
		s = act(step, s, "tick", { at: 30000 }).state;
		s = act(step, s, "next").state;
		const choiceOrders = { q1: ["c", "b", "a"], q3: ["b", "a", "c"] };
		let retry = act(step, s, "retry", { choiceOrders, at: 400000 });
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
		assert.equal(act(step, s, "next").events.length, 0);
		for (let i = 0; i < 2; i++) {
			s = act(step, s, "pick", { choice: "c" }).state;
			s = act(step, s, "next").state;
		}
		assert.equal(report(s).right, 4);
		assert.equal(report(s).summit, true);
		assert.equal(report(s).height, 2);
		retry = act(step, s, "retry");
		assert.equal(retry.state, s);
		assert.deepEqual(retry.events, []);
	});
	it("Again requests the original scope and length, Continue preserves play and Leave discards it", async () => {
		const { start, applySittingInput: step } = await subject();
		let s = open(start, 2).state;
		assert.deepEqual(act(step, s, "continue", { at: 2 }).events, []);
		assert.equal(act(step, s, "continue", { at: 2 }).state.remainingMs, 29998);
		assert.deepEqual(act(step, s, "leave", { destination: "home" }), {
			state: null,
			events: [{ type: "left", destination: "home" }],
		});
		for (const choice of ["a", "c"]) {
			s = act(step, s, "pick", { choice }).state;
			s = act(step, s, "next").state;
		}
		s = act(step, s, "retry", { choiceOrders: orders([s.questions[0]]) }).state;
		s = act(step, s, "pick", { choice: "a" }).state;
		s = act(step, s, "next").state;
		assert.deepEqual(act(step, s, "again").events, [
			{ type: "againAsked", scope: "A", n: 2 },
		]);
		const fresh = open(start, 2, { sittingId: "fresh" }).state;
		assert.equal(fresh.height, 0);
		assert.deepEqual(fresh.results, {});
		const { buildAnswerHistory: answers } = await import(
			"../../../../../../src/cloudballoon/adapters/answer-history.mjs"
		);
		const { drawQuestions } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/draw-questions.mjs"
		);
		const { storeOf, pool } = await import(
			"../../../../../support/cloudballoon/fixtures.mjs"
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
		const playing = open(start, 1, initial).state;
		const [event] = act(step, playing, "pick", { choice: "c" }).events;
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
		const { start, applySittingInput: step } = await subject();
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		const questions = [
			question("both", { services: ["A", "B", "B"] }),
			question("single", { services: ["B"] }),
			question("term", { services: [] }),
		];
		let s = open(start, 3, {
			questions,
			choiceOrders: orders(questions),
		}).state;
		for (const choice of ["c", "a", "c"]) {
			s = act(step, s, "pick", { choice }).state;
			s = act(step, s, "next").state;
		}
		assert.deepEqual(report(s).byService, {
			A: { right: 1, n: 1 },
			B: { right: 1, n: 2 },
		});
		assert.equal(report(s).n, 3);
		assert.equal(report(s).right, 2);
		s = act(step, s, "retry", { choiceOrders: orders([questions[1]]) }).state;
		s = act(step, s, "pick", { choice: "c" }).state;
		assert.deepEqual(report(s).byService.B, { right: 2, n: 2 });
	});
	it("Replaying the same inputs gives the same events with sound on or off", async () => {
		const { start, applySittingInput: step } = await subject();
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
			const opened = open(start, 1, options),
				answered = act(step, opened.state, "pick", { choice: "c" });
			return [
				...opened.events,
				...answered.events,
				...act(step, answered.state, "next").events,
			];
		}
		const events = replay("off");
		assert.deepEqual(events, replay("on"));
		assert.deepEqual(
			events.map((e) => e.type),
			["started", "questionOpened", "answered", "verdict", "ended"],
		);
	});
});
