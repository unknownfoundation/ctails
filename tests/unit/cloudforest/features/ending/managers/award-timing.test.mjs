// assigns the same second-place beat to a shared podium group.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	calculateEndAwardTiming,
	selectAwardBeat,
} from "../../../../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("assigns the same second-place beat to a shared podium group", () => {
	const timing = calculateEndAwardTiming([
		{ place: 1, seats: ["p1"] },
		{ place: 2, seats: ["p2", "p3"] },
		{ place: 4, seats: ["p4"] },
	]);
	assert.deepEqual(timing, [0, 9, 19, 36, 48]);
	assert.deepEqual(selectAwardBeat(timing, 1), { at: 9, length: 10 });
});

const AWARD_UNIT_MS = 100;
const WINNER_MOMENT_MS = 700;

const probeCeremony = ({
	stacked = false,
	shown = true,
	reduced = false,
} = {}) => {
	const calls = [];
	const tasks = [];
	const sandbox = {
		end: { name: "end" },
		main: { name: "main" },
		stackedArrangement: { matches: stacked },
		gameData: { shared: { awards: { durationMs: 2000 } } },
		awardTimingsTenths: { 2: [0, 5, 10] },
		sharedSecondAwardsTenths: [0, 1, 2, 3, 4],
		SOLO_AWARDS_WAVE_TENTHS: 6,
		THREE_AWARD_PLACES_COUNT: 3,
		readMilliseconds: (name) =>
			({ "--award-unit": AWARD_UNIT_MS, "--winner-moment": WINNER_MOMENT_MS })[
				name
			],
		schedulePageTask: (callback, milliseconds) => {
			tasks.push({ callback, milliseconds });
			return tasks.length;
		},
		clearPageTask: (id) => calls.push(["cleared", id]),
		play: (name) => calls.push(["played", name]),
		paintAwardMotionStart: (screen) => calls.push(["started", screen.name]),
		paintAwardLength: (screen, at, length) =>
			calls.push(["length", screen.name, at, length]),
		isEndingScreenShown: (page) => shown && page.name === "main",
		readReducedMotion: () => reduced,
	};
	const ceremony = runForestModules({
		paths: ["features/ending/managers/award-timing.mjs"],
		source:
			"({ startEndCeremony, stopEndCeremonyTimers, calculateEndAwardTiming })",
		sandbox,
	});
	return { ceremony, calls, tasks };
};

const TIMING = [0, 4, 9, 20, 30];
const PLACES = 2;

it("reduced motion presents the settled podium and plays the winner cue without a ceremony timer", () => {
	const { ceremony, calls, tasks } = probeCeremony({ reduced: true });
	ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => calls.push(["stopped"]),
	});
	assert.deepEqual(calls, [["played", "win"], ["stopped"]]);
	assert.deepEqual(tasks, []);
});

it("starts the ceremony at the length the places leave, ends it when the beats finish and cheers at the last place", () => {
	const { ceremony, calls, tasks } = probeCeremony();
	const stop = () => calls.push(["stopped"]);

	ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: stop,
	});

	assert.deepEqual(calls, [
		["length", "end", 9, 11],
		["started", "end"],
	]);
	assert.deepEqual(
		tasks.map(({ milliseconds }) => milliseconds),
		[20 * AWARD_UNIT_MS, 4 * AWARD_UNIT_MS],
	);
	assert.equal(tasks[0].callback, stop);
	tasks[1].callback();
	assert.deepEqual(calls.at(-1), ["played", "win"]);
});

it("keeps the ceremony to the winner's moment where the table is stacked, and cheers at once", () => {
	const { ceremony, tasks } = probeCeremony({ stacked: true });

	ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => undefined,
	});

	assert.deepEqual(
		tasks.map(({ milliseconds }) => milliseconds),
		[WINNER_MOMENT_MS, 0],
	);
});

it("cheers only for a winner and only while the ending screen is still shown", () => {
	const noWinner = probeCeremony();
	noWinner.ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: false,
		stopEndCeremony: () => undefined,
	});
	assert.equal(noWinner.tasks.length, 1);

	const left = probeCeremony({ shown: false });
	left.ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => undefined,
	});
	left.tasks[1].callback();
	assert.equal(
		left.calls.some(([name]) => name === "played"),
		false,
	);
});

it("stops both ceremony timers once, and a stop with nothing running clears nothing", () => {
	const { ceremony, calls } = probeCeremony();
	ceremony.startEndCeremony({
		timing: TIMING,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => undefined,
	});

	ceremony.stopEndCeremonyTimers();
	assert.deepEqual(
		calls.filter(([name]) => name === "cleared"),
		[
			["cleared", 1],
			["cleared", 2],
		],
	);

	ceremony.stopEndCeremonyTimers();
	assert.equal(calls.filter(([name]) => name === "cleared").length, 2);
});

it("times a single winning place by the award duration, ending its wave early, and other tables by their place count", () => {
	const { ceremony } = probeCeremony();

	const times = (groups) =>
		Array.from(ceremony.calculateEndAwardTiming(groups));

	assert.deepEqual(times([{ place: 1, seats: ["p1"] }]), [0, 14, 20]);
	assert.deepEqual(
		times([
			{ place: 1, seats: ["p1"] },
			{ place: 2, seats: ["p2"] },
		]),
		[0, 5, 10],
	);
});
