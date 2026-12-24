import assert from "node:assert/strict";
import { it } from "node:test";

export function registerVisibilityCases({ act, open, subject, types }) {
	it("Only visible question time is charged, including the instant a tab hides", async () => {
		const {
			buildSittingOpening,
			applySittingInput: step,
			buildQuestionControls: controls,
		} = await subject();
		let state = open(buildSittingOpening, 2).state;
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
		assert.equal(state.lastAt, 7203000);
		state = act(step, state, "tick", { at: 7203000.25 }).state;
		assert.equal(state.remainingMs, 29999.75);
		state = act(step, state, "tick", { at: 7500000 }).state;
		assert.deepEqual(state.signalsSent, ["10"]);
	});
	it("hiding before two warnings preserves active time and each warning crosses once after return", async () => {
		const { buildSittingOpening, applySittingInput: step } = await subject();
		const initial = open(buildSittingOpening, 1, { seconds: 60 }).state;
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
}

export function registerDeadlineCases({
	act,
	open,
	orders,
	pair,
	subject,
	types,
}) {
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
		it(title + " and the terminal result occurs once", async () => {
			const { buildSittingOpening, applySittingInput: step } = await subject();
			const { buildSittingReport: report } = await import(
				"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
			);
			const question = pair();
			const initial = open(buildSittingOpening, 1, {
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
}

export function registerClockInstantCases({ act, open, subject }) {
	it("Start and Next while hidden open a paused question", async () => {
		const { buildSittingOpening, applySittingInput: step } = await subject();
		const hidden = open(buildSittingOpening, 2, { visible: false }).state;
		assert.equal(hidden.isRunning, false);
		const verdict = act(step, hidden, "pick", { choice: "c", at: 100 }).state;
		const next = act(step, verdict, "next", { at: 500 }).state;
		assert.equal(next.isRunning, false);
		assert.equal(
			act(step, next, "tick", { at: 1000000 }).state.remainingMs,
			30000,
		);
	});
	it("A current input requires a finite instant and an older instant cannot rewind the clock", async () => {
		const { buildSittingOpening, applySittingInput: step } = await subject();
		const state = open(buildSittingOpening, 2, { at: 20 }).state;
		const verdict = act(step, state, "pick", { choice: "a", at: 30 }).state;
		for (const at of [undefined, NaN, Infinity, null]) {
			assert.throws(
				() => open(buildSittingOpening, 2, { at, visible: false }),
				/instant/,
			);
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
				.state.lastAt,
			50,
		);
		assert.equal(
			act(step, state, "tick", { sittingId: "old", at: undefined }).state,
			state,
		);
		const resumed = act(step, verdict, "next", { at: 29.5 }).state;
		assert.equal(resumed.lastAt, 30);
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
		assert.equal(shown.lastAt, 32);
		assert.equal(verdict.isRunning, false);
		assert.equal(verdict.remainingMs, 29990);
	});
}
