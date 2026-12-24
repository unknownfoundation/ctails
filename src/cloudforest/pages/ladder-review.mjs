// Registered Ladder scenes come from legal hands, turns and verdicts.
import { VERDICT_RIGHT, VERDICT_WRONG } from "../consts/game-vocabulary.mjs";
import { ladderGame } from "./scheduled-rules.mjs";
import { coverStates, buildReviewPosition } from "./review-position.mjs";

const HAND_SEED = 3;

const FULL_TABLE = 4;
const REVIEW_SEED_LIMIT = 64;

export function buildLadderReviewPosition(parameters) {
	const state = parameters.get("state") ?? "choose";
	let position = buildReviewPosition(ladderGame, parameters, {
		seed: HAND_SEED,
	});
	if (state === "down" && position.table.seats.length === FULL_TABLE) {
		for (
			let seed = 0;
			seed < REVIEW_SEED_LIMIT &&
			!position
				.actions("play")
				.some(({ id }) => position.table.cardPlaces[id].kind === "ace");
			seed++
		) {
			position = buildReviewPosition(ladderGame, parameters, { seed });
		}
	}
	const { move, answer } = position;
	function pick(kind) {
		const selected = position
			.actions("play")
			.find(({ id }) => position.table.cardPlaces[id].kind === kind);
		if (!selected && kind)
			throw new Error("No " + kind + " in Ladder review " + parameters);
		move("play", selected ? { id: selected.id } : {});
	}
	function applyCompleteReviewTurn(outcome, kind) {
		pick(kind);
		answer(outcome);
		move("next");
	}
	if (parameters.get("screen") === "end") {
		while (!position.table.endReason) applyCompleteReviewTurn(VERDICT_RIGHT);
		return position.table;
	}
	if (state === "choose") return position.table;
	if (state === "down") {
		applyCompleteReviewTurn(VERDICT_RIGHT, "number");
		for (const _seat of position.table.seats.slice(1))
			applyCompleteReviewTurn(VERDICT_WRONG);
	}
	const rungChange = state === "down" || state === "up";
	const clampedMiss =
		state === "down" && position.table.seats.length === FULL_TABLE;
	pick(clampedMiss ? "ace" : rungChange ? "number" : undefined);
	if (state === "signal30") return position.firstWarning();
	if (coverStates.includes(state)) return position.cover(state);
	if (state === "up") answer(VERDICT_RIGHT);
	if (state === "down" || state === "stay") answer(VERDICT_WRONG);
	if (state === "late") answer("late");
	if (state === "shown") move("show");
	return position.table;
}
