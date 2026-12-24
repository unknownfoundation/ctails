// Registered Ladder scenes come from legal hands, turns and verdicts.
import { VERDICT_RIGHT, VERDICT_WRONG } from "../engine/game-vocabulary.mjs";
import { ladderGame } from "../engine/games/scheduled-rules.mjs";
import { COVER_STATES, buildReviewPosition } from "./review-position.mjs";

const HAND_SEED = 3;

const FULL_TABLE = 4;
const REVIEW_SEED_LIMIT = 64;

export function buildLadderReviewPosition(params) {
	const state = params.get("state") ?? "choose";
	let position = buildReviewPosition(ladderGame, params, { seed: HAND_SEED });
	if (state === "down" && position.table.seats.length === FULL_TABLE) {
		for (
			let seed = 0;
			seed < REVIEW_SEED_LIMIT &&
			!position
				.actions("play")
				.some(({ id }) => position.table.cardPlaces[id].kind === "ace");
			seed++
		) {
			position = buildReviewPosition(ladderGame, params, { seed });
		}
	}
	const { move, answer } = position;
	function pick(kind) {
		const selected = position
			.actions("play")
			.find(({ id }) => position.table.cardPlaces[id].kind === kind);
		if (!selected && kind)
			throw new Error("No " + kind + " in Ladder review " + params);
		move("play", selected ? { id: selected.id } : {});
	}
	function completeReviewTurn(outcome, kind) {
		pick(kind);
		answer(outcome);
		move("next");
	}
	if (params.get("screen") === "end") {
		while (!position.table.endReason) completeReviewTurn(VERDICT_RIGHT);
		return position.table;
	}
	if (state === "choose") return position.table;
	if (state === "down") {
		completeReviewTurn(VERDICT_RIGHT, "number");
		for (const _seat of position.table.seats.slice(1))
			completeReviewTurn(VERDICT_WRONG);
	}
	const rungChange = state === "down" || state === "up";
	const clampedMiss =
		state === "down" && position.table.seats.length === FULL_TABLE;
	pick(clampedMiss ? "ace" : rungChange ? "number" : undefined);
	if (state === "signal30") return position.firstWarning();
	if (COVER_STATES.includes(state)) return position.cover(state);
	if (state === "up") answer(VERDICT_RIGHT);
	if (state === "down" || state === "stay") answer(VERDICT_WRONG);
	if (state === "late") answer("late");
	if (state === "shown") move("show");
	return position.table;
}
