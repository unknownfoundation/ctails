// Length choices, visit preference and clock thresholds at their boundaries.
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	offeredRules,
	rules,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import { resolveCountdownSignal } from "../../../../../../src/shared/controls/resolve-countdown-signal.mjs";
import {
	buildQuizPreference,
	selectQuizLength,
} from "../../../../../../src/cloudballoon/features/quiz/engine/quiz-setup.mjs";

const TIME_PATTERN = /time/i;
const THROWS_TEXT_PATTERN = /8/;
const THROWS_TEXT_EXPRESSION = /60/;
const INSTANT_PATTERN = /instant/;
const TOTAL_PATTERN = /total/i;

const subject = () =>
	import(
		"../../../../../../src/cloudballoon/features/quiz/engine/answer-clock.mjs"
	);
it("Total pool size determines every length boundary", async () => {
	const { buildClockSetup: setup } = await subject();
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
	const { buildClockSetup: setup } = await subject();
	for (const total of [-1, 2.5, NaN])
		assert.throws(() => setup({ total, rules }), new RegExp(TOTAL_PATTERN));
});
it("Only an explicit selection replaces the visit preference", async () => {
	const { buildClockSetup: setup } = await subject();
	const initial = buildQuizPreference(rules);
	assert.deepEqual(initial, { length: 20, seconds: 30 });
	const visit = selectQuizLength({
		preference: initial,
		total: 100,
		length: 60,
		rules,
	});
	const open = (total) =>
		setup({ total, rules, preference: visit.length, seconds: visit.seconds });
	assert.equal(open(47).length, 40);
	assert.equal(
		open(100).length,
		60,
		"the smaller pool did not replace the 60-question preference",
	);
	assert.deepEqual(
		[8, 100].map((n) => open(n).length),
		[8, 60],
	);
	assert.throws(
		() => selectQuizLength({ preference: visit, total: 8, length: 8, rules }),
		new RegExp(THROWS_TEXT_PATTERN),
	);
	assert.deepEqual(visit, { length: 60, seconds: 30 });
	const shorter = selectQuizLength({
		preference: visit,
		total: 40,
		length: 40,
		rules,
	});
	assert.throws(
		() =>
			selectQuizLength({ preference: shorter, total: 47, length: 60, rules }),
		new RegExp(THROWS_TEXT_EXPRESSION),
	);
	assert.deepEqual(shorter, { length: 40, seconds: 30 });
});
it("Selects the question time for this visit independently of length", async () => {
	const {
		selectQuizTime,
		calculateDurationMilliseconds,
		buildClockSetup: setup,
	} = await subject();
	const initial = buildQuizPreference(offeredRules);
	let visit = initial;
	for (const seconds of [60, 180, 120]) {
		visit = selectQuizTime(visit, seconds, offeredRules);
		for (const total of [8, 40, 100])
			assert.equal(
				setup({
					total,
					rules: offeredRules,
					preference: visit.length,
					seconds: visit.seconds,
				}).durationMs,
				seconds * 1000,
			);
	}
	for (const invalid of [0, 15, 30, "60", Infinity])
		assert.throws(
			() => selectQuizTime(visit, invalid, offeredRules),
			new RegExp(TIME_PATTERN),
		);
	assert.deepEqual(visit, { ...initial, seconds: 120 });
	assert.equal(initial.seconds, 60);
	assert.throws(
		() => calculateDurationMilliseconds(90, offeredRules),
		new RegExp(TIME_PATTERN),
	);
});
it("The page publishes the three question durations and no way to add time to a question", async () => {
	const { quizRules: gameRules } = await import(
		"../../../../../../src/cloudballoon/build/content/quiz-rules.mjs"
	);
	assert.deepEqual(gameRules.time, { choices: [60, 120, 180], chosen: 120 });
	assert.ok(Object.isFrozen(gameRules.time.choices));
});
it("A fresh setup has two minutes chosen, and a chosen time of the visit still wins", async () => {
	const { selectQuizTime } = await subject();
	const { quizRules: gameRules } = await import(
		"../../../../../../src/cloudballoon/build/content/quiz-rules.mjs"
	);
	assert.equal(gameRules.time.chosen, 120);
	const fresh = buildQuizPreference(gameRules);
	assert.equal(fresh.seconds, 120);
	assert.equal(selectQuizTime(fresh, 180, gameRules).seconds, 180);
	assert.equal(
		buildQuizPreference({
			...offeredRules,
			time: { ...offeredRules.time, chosen: 120 },
		}).seconds,
		120,
	);
});
it("Thirty seconds is no choice: a visit cannot select it and the page offers one, two and three minutes", async () => {
	const { selectQuizTime } = await subject();
	const { quizRules: gameRules } = await import(
		"../../../../../../src/cloudballoon/build/content/quiz-rules.mjs"
	);
	const visit = buildQuizPreference(gameRules);
	assert.throws(
		() => selectQuizTime(visit, 30, gameRules),
		new RegExp(TIME_PATTERN),
	);
	assert.equal(visit.seconds, 120);
});
it("A setup that names no time offers the time a new visit starts with", async () => {
	const { buildClockSetup: setup } = await subject();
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
it("Every eligible threshold is crossed once, at the exact millisecond", async () => {
	const { listClockSignals: crossings } = await subject();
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
	const { applyClockInstant } = await subject();
	const running = {
		remainingMs: 2000,
		isRunning: true,
		lastAt: 10,
		signalsSent: [],
		rules,
		signalAt: resolveCountdownSignal,
	};
	assert.equal(applyClockInstant(running, 10.25).state.remainingMs, 1999.75);
	assert.equal(applyClockInstant(running, 4000).state.remainingMs, 0);
	assert.equal(applyClockInstant(running, 9).state.remainingMs, 2000);
	assert.throws(
		() => applyClockInstant(running, NaN),
		new RegExp(INSTANT_PATTERN),
	);
	const paused = { ...running, isRunning: false };
	assert.deepEqual(applyClockInstant(paused, 10000), {
		state: { ...paused, lastAt: 10000 },
		events: [],
	});
});
