// Sitting transitions and ordered events from tagged player and clock inputs.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { question, rules, resolveCountdownSignal } from "./fixtures.mjs";

import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

const subject = () => import("../../../src/cloudballoon/engine/sitting.mjs");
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
		at: state.runningSince ?? 0,
		...changes,
	});
}
const types = (result) => result.events.map((e) => e.type);
const pair = () => {
	const q = question("two");
	q.choices[0].is_right = true;
	return q;
};
describe("The sitting", () => {
	it("16. Start opens a complete distinct draw with the supplied choice orders", async () => {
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
		const { step: _step } = await subject();
		const twenty = open(start, 20, { seconds: 120 });
		assert.equal(twenty.events[0].durationMs, 120000);
		assert.throws(() => open(start, 1, { seconds: 15 }), /time/i);
		assert.equal(result.state.remainingMs, 30000);
		assert.equal(result.state.round, 1);
		assert.ok(Object.isFrozen(result.state.questions[0].choices[0]));
		const { report } = await import(
			"../../../src/cloudballoon/engine/sitting-report.mjs"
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
	it("17. Picking one confirms immediately by ID and moves height once", async () => {
		const { start, step } = await subject();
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
	it("18. Two picks toggle in order and Confirm requires exactly the right set", async () => {
		const { start, step } = await subject();
		const q = pair();
		const begin = () =>
			open(start, 1, { questions: [q], choiceOrders: orders([q]) }).state;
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
	it("19. Every resolution clamps height and corrections count once per original ID", async () => {
		const { start, step } = await subject();
		const { report } = await import(
			"../../../src/cloudballoon/engine/sitting-report.mjs"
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
	it("20. Stale tags leave the clock untouched and locked controls emit nothing", async () => {
		const { start, step } = await subject();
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
		const { controls } = await subject();
		assert.equal(controls(end).required, 0);
	});
	it("21. Only visible question time is charged, including the instant a tab hides", async () => {
		const { start, step, controls } = await subject();
		let state = open(start, 2).state;
		assert.equal(controls(state).endsRound, false);
		assert.equal(controls(state).position, 1);
		assert.equal(controls(state).secondsLeft, 30);
		state = act(step, state, "visibility", {
			visible: false,
			at: 2400.125,
		}).state;
		assert.equal(state.remainingMs, 27599.875);
		state = act(step, state, "visibility", {
			visible: true,
			at: 3602400.125,
		}).state;
		state = act(step, state, "pick", { choice: "c", at: 3603000 }).state;
		assert.equal(state.remainingMs, 27000);
		const second = act(step, state, "next", { at: 7203000 });
		assert.deepEqual(types(second), ["questionOpened"]);
		state = second.state;
		assert.equal(controls(state).endsRound, true);
		assert.equal(controls(state).position, 2);
		assert.equal(controls({ ...state, remainingMs: 1000.5 }).secondsLeft, 2);
		assert.equal(state.remainingMs, 30000);
		assert.equal(state.runningSince, 7203000);
		state = act(step, state, "tick", { at: 7203000.25 }).state;
		assert.equal(state.remainingMs, 29999.75);
		state = act(step, state, "tick", { at: 7500000 }).state;
		assert.deepEqual(state.signalsSent, ["10"]);
	});
	it("N102 hiding before two warnings preserves active time and each warning crosses once after return", async () => {
		const { start, step } = await subject();
		const initial = open(start, 1, { seconds: 60 }).state;
		const hidden = act(step, initial, "visibility", {
			visible: false,
			at: 29999,
		});
		const behind = act(step, hidden.state, "tick", { at: 90000 });
		const shown = act(step, behind.state, "visibility", {
			visible: true,
			at: 120000,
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
			const result = act(step, state, "tick", { at });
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
		it("N103 " + title + " and the terminal result occurs once", async () => {
			const { start, step } = await subject();
			const { report } = await import(
				"../../../src/cloudballoon/engine/sitting-report.mjs"
			);
			const question = pair();
			const initial = open(start, 1, {
				questions: [question],
				choiceOrders: orders([question]),
			}).state;
			const firstPick = act(step, initial, "pick", { choice: "a" }).state;
			const secondPick = act(step, firstPick, "pick", { choice: "c" }).state;
			const ready = act(step, secondPick, "tick", { at: 29998 }).state;
			const at = { confirm: confirmAt, tick: tickAt };
			const first = act(step, ready, inputs[0], { at: at[inputs[0]] });
			const second = act(step, first.state, inputs[1], { at: at[inputs[1]] });
			assert.deepEqual([...types(first), ...types(second)], events);
			const laterExpiry = act(step, second.state, "tick", { at: 30000 });
			const laterPick = act(step, laterExpiry.state, "pick", {
				choice: "a",
				at: 30000,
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
		const { start, step } = await subject();
		const hidden = open(start, 2, { visible: false }).state;
		assert.equal(hidden.runningSince, null);
		const verdict = act(step, hidden, "pick", { choice: "c", at: 100 }).state;
		const next = act(step, verdict, "next", { at: 500 }).state;
		assert.equal(next.runningSince, null);
		assert.equal(
			act(step, next, "tick", { at: 1000000 }).state.remainingMs,
			30000,
		);
	});
	it("A current input requires a finite instant and an older instant cannot rewind the clock", async () => {
		const { start, step } = await subject();
		const state = open(start, 2, { at: 20 }).state;
		const verdict = act(step, state, "pick", { choice: "a", at: 30 }).state;
		for (const at of [undefined, NaN, Infinity, null]) {
			assert.throws(() => open(start, 2, { at, visible: false }), /instant/);
			assert.throws(() => act(step, verdict, "next", { at }), /instant/);
		}
		const last = act(step, verdict, "next", { at: 40 }).state;
		const finalVerdict = act(step, last, "pick", { choice: "c", at: 45 }).state;
		const ended = act(step, finalVerdict, "next", { at: 50 }).state;
		assert.throws(
			() =>
				act(step, ended, "retry", {
					at: undefined,
					choiceOrders: ended.choiceOrders,
				}),
			/instant/,
		);
		assert.equal(ended.phase, "report");
		assert.equal(ended.round, 1);
		assert.equal(
			act(step, ended, "retry", { at: 49.5, choiceOrders: ended.choiceOrders })
				.state.runningSince,
			50,
		);
		assert.equal(
			act(step, state, "tick", { sittingId: "old", at: undefined }).state,
			state,
		);
		const resumed = act(step, verdict, "next", { at: 29.5 }).state;
		assert.equal(resumed.runningSince, 30);
		const older = act(step, resumed, "tick", { at: 29.5 }).state;
		assert.equal(older.remainingMs, 30000);
		assert.equal(act(step, older, "tick", { at: 31 }).state.remainingMs, 29999);
		const hidden = act(step, older, "visibility", {
			visible: false,
			at: 32,
		}).state;
		const shown = act(step, hidden, "visibility", {
			visible: true,
			at: 31,
		}).state;
		assert.equal(shown.runningSince, 32);
		assert.equal(verdict.runningSince, null);
		assert.equal(verdict.remainingMs, 29990);
	});
	it("Confirmed Leave after expiry follows the late verdict to its destination", async () => {
		const { start, step } = await subject();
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
	it("23. Expiry beats full or provisional picks at the deadline and emits one horn cue", async () => {
		const { start, step } = await subject();
		const q = pair();
		const begin = () =>
			open(start, 1, { questions: [q], choiceOrders: orders([q]) }).state;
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
	it("24. Only the question that expires is late, Next opens a full clock, and Retry keeps the chosen time", async () => {
		const { start, step, controls } = await subject();
		const { report } = await import(
			"../../../src/cloudballoon/engine/sitting-report.mjs"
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
		assert.equal(started.state.durationMs, NEW_VISIT_SECONDS * 1000);
		assert.equal(started.state.remainingMs, NEW_VISIT_SECONDS * 1000);
	});
	it("A question runs on the time the visitor set: an extend input at ten seconds left adds nothing and says nothing", async () => {
		const { start, step } = await subject();
		const state = open(start, 2).state;
		const TEN_SECONDS_LEFT_AT = 20000;
		const result = act(step, state, "extend", { at: TEN_SECONDS_LEFT_AT });
		assert.deepEqual(types(result), ["timeSignal"]);
		assert.equal(result.state.remainingMs, 10000);
		assert.equal(result.state.durationMs, 30000);
	});
	it("25. Retry carries earned rights and height, and summit Retry is inert", async () => {
		const { start, step } = await subject();
		const { report } = await import(
			"../../../src/cloudballoon/engine/sitting-report.mjs"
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
			{ type: "retryStarted", missedIds: ["q1", "q3"], durationMs: 30000 },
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
	it("26. Again requests the original scope and length, Continue preserves play and Leave discards it", async () => {
		const { start, step } = await subject();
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
		const { createAnswerHistory: answers } = await import(
			"../../../src/cloudballoon/adapters/answer-history.mjs"
		);
		const { drawQuestions } = await import(
			"../../../src/cloudballoon/engine/draw-questions.mjs"
		);
		const { storeOf, pool } = await import("./fixtures.mjs");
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
				histories: { A: history.answered("A") },
				seed: 0,
			});
		const initial = draw();
		const playing = open(start, 1, initial).state;
		const [event] = act(step, playing, "pick", { choice: "c" }).events;
		history.add(event.area, event.id);
		assert.deepEqual(
			answers({ fingerprint: "fixture", areas, rows: ["A"], store }).answered(
				"A",
			),
			[event.id],
		);
		assert.notEqual(draw().questions[0].id, event.id);
	});
	it("27. Each distinct service counts its original questions and current rights", async () => {
		const { start, step } = await subject();
		const { report } = await import(
			"../../../src/cloudballoon/engine/sitting-report.mjs"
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
	it("33. Replaying the same inputs gives the same events with sound on or off", async () => {
		const { start, step } = await subject();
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
