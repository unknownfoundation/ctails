// Length choices, visit preference and clock thresholds at their boundaries.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { offeredRules, rules, resolveCountdownSignal } from "./fixtures.mjs";

const subject = () =>
	import("../../../src/cloudballoon/engine/answer-clock.mjs");
describe("The question clock and Setup", () => {
	it("exports only time selection, clock state and signal operations", async () => {
		assert.deepEqual(Object.keys(await subject()).sort(), [
			"MS_PER_SECOND",
			"clockInstant",
			"crossings",
			"durationMs",
			"lengthPreference",
			"settleClock",
			"setup",
		]);
	});
	it("4. Total pool size determines every length boundary", async () => {
		const { setup } = await subject();
		for (const [total, expected] of [
			[0, 0],
			[1, 1],
			[5, 5],
			[19, 19],
			[20, 20],
			[21, 20],
			[39, 20],
			[40, 40],
			[41, 40],
			[59, 40],
			[60, 60],
			[61, 60],
			[100, 60],
		]) {
			assert.deepEqual(setup({ total, rules: offeredRules, preference: 60 }), {
				length: expected,
				durationMs: 60000,
			});
		}
		assert.equal(setup({ total: 80, rules }).length, 20);
	});
	it("rejects question totals that are negative, fractional or unreadable", async () => {
		const { setup } = await subject();
		for (const total of [-1, 2.5, NaN])
			assert.throws(() => setup({ total, rules }), /total/i);
	});
	it("N097 · 5. Only an explicit selection replaces the visit preference", async () => {
		const { lengthPreference } = await subject();
		const visit = lengthPreference(rules);
		assert.equal(visit.open(100).length, 20);
		visit.select(100, 60);
		assert.equal(visit.open(47).length, 40);
		assert.equal(
			visit.open(100).length,
			60,
			"the smaller pool did not replace the 60-question preference",
		);
		assert.deepEqual(
			[8, 100].map((n) => visit.open(n).length),
			[8, 60],
		);
		assert.throws(() => visit.select(8, 8), /8/);
		assert.equal(visit.open(100).length, 60);
		visit.select(40, 40);
		assert.equal(visit.open(100).length, 40);
		assert.throws(() => visit.select(47, 60), /60/);
		assert.equal(visit.open(100).length, 40);
	});
	it("6. Selects the question time for this visit independently of length", async () => {
		const { lengthPreference, durationMs } = await subject();
		const visit = lengthPreference(offeredRules);
		for (const seconds of [60, 180, 120]) {
			if (seconds !== 60) visit.selectTime(seconds);
			for (const total of [8, 40, 100])
				assert.equal(visit.open(total).durationMs, seconds * 1000);
		}
		for (const invalid of [0, 15, 30, "60", Infinity])
			assert.throws(() => visit.selectTime(invalid), /time/i);
		assert.equal(visit.open(8).durationMs, 120000);
		assert.equal(lengthPreference(offeredRules).open(8).durationMs, 60000);
		assert.throws(() => durationMs(90, offeredRules), /time/i);
	});
	it("The page publishes the three question durations and no way to add time to a question", async () => {
		const { QUIZ_RULES: RULES } = await import(
			"../../../src/cloudballoon/pages/quiz-rules.mjs"
		);
		assert.deepEqual(RULES.time, { choices: [60, 120, 180], chosen: 120 });
		assert.ok(Object.isFrozen(RULES.time.choices));
	});
	it("25. A fresh setup has two minutes chosen, and a chosen time of the visit still wins", async () => {
		const { lengthPreference } = await subject();
		const { QUIZ_RULES: RULES } = await import(
			"../../../src/cloudballoon/pages/quiz-rules.mjs"
		);
		assert.equal(RULES.time.chosen, 120);
		const fresh = lengthPreference(RULES);
		assert.equal(fresh.open(8).durationMs, 120000);
		fresh.selectTime(180);
		assert.equal(fresh.open(8).durationMs, 180000);
		assert.equal(
			lengthPreference({
				...offeredRules,
				time: { ...offeredRules.time, chosen: 120 },
			}).open(8).durationMs,
			120000,
		);
	});
	it("26. Thirty seconds is no choice: a visit cannot select it and the page offers one, two and three minutes", async () => {
		const { lengthPreference } = await subject();
		const { QUIZ_RULES: RULES } = await import(
			"../../../src/cloudballoon/pages/quiz-rules.mjs"
		);
		const visit = lengthPreference(RULES);
		const opened = visit.open(8);
		assert.throws(() => visit.selectTime(30), /time/i);
		assert.deepEqual(visit.open(8), opened);
	});
	it("A setup that names no time offers the time a new visit starts with", async () => {
		const { setup } = await subject();
		const NEW_VISIT_SECONDS = 120;
		assert.equal(
			setup({
				total: 8,
				rules: {
					...offeredRules,
					time: { ...offeredRules.time, chosen: NEW_VISIT_SECONDS },
				},
			}).durationMs,
			NEW_VISIT_SECONDS * 1000,
		);
		assert.equal(
			setup({ total: 8, rules: offeredRules, seconds: 60 }).durationMs,
			60000,
		);
	});
	it("22. Every eligible threshold is crossed once, at the exact millisecond", async () => {
		const { crossings } = await subject();
		function cross(before, after, sent = []) {
			return crossings({
				before,
				after,
				rules,
				signalsSent: sent,
				signalAt: resolveCountdownSignal,
			});
		}
		for (const [at, id, figure] of [
			[60000, "60", 1],
			[30000, "30", 30],
			[10000, "10", 10],
		]) {
			assert.deepEqual(cross(at + 2, at + 1), []);
			assert.deepEqual(cross(at + 1, at), [
				{ type: "timeSignal", signalId: id, thresholdMs: at, figure },
			]);
			assert.deepEqual(cross(at, at - 1), []);
			assert.deepEqual(cross(at + 1, at - 1, [id]), []);
		}
		assert.deepEqual(
			cross(900000, 0).map((s) => s.signalId),
			["60", "30", "10"],
		);
		assert.deepEqual(
			cross(60000, 0).map((s) => s.signalId),
			["30", "10"],
		);
		assert.deepEqual(cross(60000, 59999), []);
		const { settleClock } = await subject();
		const running = {
			remainingMs: 2000,
			durationMs: 300000,
			runningSince: 10,
			lastAt: 10,
			signalsSent: [],
			rules,
			signalAt: resolveCountdownSignal,
		};
		assert.equal(settleClock(running, 10.25).state.remainingMs, 1999.75);
		assert.equal(settleClock(running, 4000).state.remainingMs, 0);
		assert.equal(settleClock(running, 9).state.remainingMs, 2000);
		assert.throws(() => settleClock(running, NaN), /instant/);
		const paused = { ...running, runningSince: null };
		assert.deepEqual(settleClock(paused, 10000), {
			state: { ...paused, lastAt: 10000 },
			events: [],
		});
	});
});
