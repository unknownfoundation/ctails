// Beats use tenths of a second so CSS and the sound cue share the same family duration.
import { THREE_WINNERS, FOUR_WINNERS, finishEndCeremony } from "./ending.mjs";
import { gameData, narrow } from "../../../game-tables.mjs";
import { readMilliseconds } from "../../table/managers/token-reads.mjs";
import { end, main } from "../../../board-page.mjs";
import { play } from "../../table/managers/sound-cues.mjs";

const TWO_PLACES_AWARDS = [0, 14, 32, 44];
const THREE_PLACES_AWARDS = [0, 10, 20, 36, 46];
const FOUR_PLACES_AWARDS = [0, 9, 19, 28, 42, 50];
const AWARD_TIMINGS = [
	null,
	null,
	TWO_PLACES_AWARDS,
	THREE_PLACES_AWARDS,
	FOUR_PLACES_AWARDS,
];
const SHARED_SECOND_AWARDS = [0, 9, 19, 36, 48];
const SOLO_AWARDS_WAVE = 8;
export function endAwardTiming(groups) {
	// When a place is shared, its seats take their cue together.
	const sharedSecond =
		groups.length === THREE_WINNERS &&
		groups[1].seats.length === 2 &&
		groups[2].place === FOUR_WINNERS;
	if (sharedSecond) return SHARED_SECOND_AWARDS;
	if (groups.length > 1) return AWARD_TIMINGS[groups.length];
	const finish =
		gameData.shared.awards.durationMs / readMilliseconds("--award-unit");
	return [0, finish - SOLO_AWARDS_WAVE, finish];
}

export function selectAwardBeat(timing, index) {
	return (
		timing && { at: timing[index], length: timing[index + 1] - timing[index] }
	);
}
export function startEndCeremony(timing, placeCount, hasWinner) {
	const [allAt, finish] = timing.slice(placeCount);
	end.style.setProperty("--award-all-at", allAt);
	end.style.setProperty("--award-all-length", finish - allAt);
	const unit = readMilliseconds("--award-unit");
	const duration = narrow.matches
		? readMilliseconds("--winner-moment")
		: finish * unit;
	const cheerAt = narrow.matches ? 0 : timing[placeCount - 1] * unit;
	void end.offsetWidth;
	end.classList.add("end-animated");
	awardFinish = window.setTimeout(finishEndCeremony, duration);
	if (hasWinner)
		awardCheer = window.setTimeout(() => {
			if (main.dataset.screen === "end") play("win");
		}, cheerAt);
}

let awardFinish;
let awardCheer;
export function cancelEndCeremonyTimers() {
	if (awardFinish !== undefined) window.clearTimeout(awardFinish);
	if (awardCheer !== undefined) window.clearTimeout(awardCheer);
	awardFinish = awardCheer = undefined;
}
