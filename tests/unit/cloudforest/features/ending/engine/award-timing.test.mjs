// assigns the same second-place beat to a shared podium group.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	awardTimingsTenths,
	SOLO_AWARDS_WAVE_TENTHS,
	sharedSecondAwardsTenths,
	THREE_AWARD_PLACES_COUNT,
} from "../../../../../../src/cloudforest/features/ending/ending-awards.mjs";
import {
	calculateEndAwardTiming,
	readAwardBeat,
} from "../../../../../../src/cloudforest/features/ending/engine/award-timing.mjs";

it("assigns the same second-place beat to a shared podium group", () => {
	const timing = calculateEndAwardTiming(
		[
			{ place: 1, seats: ["p1"] },
			{ place: 2, seats: ["p2", "p3"] },
			{ place: 4, seats: ["p4"] },
		],
		{
			byPlaces: awardTimingsTenths,
			sharedSecond: sharedSecondAwardsTenths,
			soloWave: SOLO_AWARDS_WAVE_TENTHS,
			sharedPlaces: THREE_AWARD_PLACES_COUNT,
			firstPlace: 1,
		},
	);
	assert.deepEqual(timing, [0, 9, 19, 36, 48]);
	assert.deepEqual(readAwardBeat(timing, 1), { at: 9, length: 10 });
});

it("times a single winning place by the award duration, ending its wave early, and other tables by their place count", () => {
	const settings = {
		byPlaces: { 2: [0, 5, 10] },
		sharedSecond: [0, 1, 2, 3, 4],
		soloWave: 6,
		sharedPlaces: 3,
		firstPlace: 1,
	};
	const times = (groups) => calculateEndAwardTiming(groups, settings, 20);

	assert.deepEqual(times([{ place: 1, seats: ["p1"] }]), [0, 14, 20]);
	assert.deepEqual(
		times([
			{ place: 1, seats: ["p1"] },
			{ place: 2, seats: ["p2"] },
		]),
		[0, 5, 10],
	);
});
