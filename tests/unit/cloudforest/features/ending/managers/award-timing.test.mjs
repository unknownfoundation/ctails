// assigns the same second-place beat to a shared podium group.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { bindSoundCues } from "../../../../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	startEndCeremony,
	stopEndCeremonyTimers,
} from "../../../../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const AWARD_UNIT_MS = 100;

const WINNER_MOMENT_MS = 700;

const probeCeremony = (
	test,
	{ stacked = false, shown = true, reduced = false } = {},
) => {
	const calls = [];
	const tasks = [];
	const lengths = new Map();
	const end = {
		style: {
			setProperty(name, value) {
				lengths.set(name, value);
				if (name === "--award-all-length")
					calls.push(["length", "end", lengths.get("--award-all-at"), value]);
			},
		},
		classList: { add: () => calls.push(["started", "end"]) },
	};
	const main = { dataset: { screen: shown ? "end" : "setup" } };
	test.after(() => {
		stopEndCeremonyTimers();
		Reflect.deleteProperty(globalThis, "document");
		Reflect.deleteProperty(globalThis, "window");
		Reflect.deleteProperty(globalThis, "getComputedStyle");
	});
	const sound = builtDocument(
		'<button class="fam-sound">Sound</button>',
	).querySelector(".fam-sound");
	globalThis.document = {
		documentElement: {},
		getElementById: (id) =>
			({
				end,
				main,
				table: {},
				"game-data": {
					textContent:
						'{"layout":{"screenClasses":{"phone":{"arrangement":"stacked"}}}}',
				},
			})[id],
		querySelector: (selector) => (selector === ".fam-sound" ? sound : null),
		querySelectorAll: () => [],
	};
	globalThis.window = {
		addEventListener: () => undefined,
		setTimeout(callback, milliseconds) {
			tasks.push({ callback, milliseconds });
			return tasks.length;
		},
		clearTimeout: (id) => calls.push(["cleared", id]),
		CTales: {
			forestSound: {
				isOn: () => true,
				play: (name) => calls.push(["played", name]),
			},
		},
	};
	globalThis.getComputedStyle = () => ({
		getPropertyValue: (name) =>
			({
				"--award-unit": `${AWARD_UNIT_MS}ms`,
				"--winner-moment": `${WINNER_MOMENT_MS}ms`,
				"--motion-preference": reduced ? "reduce" : "full",
			})[name],
	});
	startBoardPage({ params: {} });
	bindSoundCues();
	const ceremony = {
		startEndCeremony: (options) =>
			startEndCeremony({ ...options, isStacked: stacked }),
		stopEndCeremonyTimers,
	};
	return { ceremony, calls, tasks };
};

const TIMING = [0, 4, 9, 20, 30];

const PLACES = 2;

it("reduced motion presents the settled podium and plays the winner cue without a ceremony timer", (test) => {
	const { ceremony, calls, tasks } = probeCeremony(test, { reduced: true });
	ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => calls.push(["stopped"]),
	});
	assert.deepEqual(calls, [["played", "win"], ["stopped"]]);
	assert.deepEqual(tasks, []);
});

it("starts the ceremony at the length the places leave, ends it when the beats finish and cheers at the last place", (test) => {
	const { ceremony, calls, tasks } = probeCeremony(test);
	const stop = () => calls.push(["stopped"]);

	ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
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

it("keeps the ceremony to the winner's moment where the table is stacked, and cheers at once", (test) => {
	const { ceremony, tasks } = probeCeremony(test, { stacked: true });

	ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
		placeCount: PLACES,
		hasWinner: true,
		stopEndCeremony: () => undefined,
	});

	assert.deepEqual(
		tasks.map(({ milliseconds }) => milliseconds),
		[WINNER_MOMENT_MS, 0],
	);
});

it("cheers only for a winner and only while the ending screen is still shown", (test) => {
	const noWinner = probeCeremony(test);
	noWinner.ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
		placeCount: PLACES,
		hasWinner: false,
		stopEndCeremony: () => undefined,
	});
	assert.equal(noWinner.tasks.length, 1);

	noWinner.ceremony.stopEndCeremonyTimers();
	const left = probeCeremony(test, { shown: false });
	left.ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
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

it("stops both ceremony timers once, and a stop with nothing running clears nothing", (test) => {
	const { ceremony, calls } = probeCeremony(test);
	ceremony.startEndCeremony({
		timing: TIMING,
		unit: AWARD_UNIT_MS,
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
