// The review advances Collect through the same legal moves as the live table.
import { JOKER_KIND_ID } from "../../engine/deck/deck-vocabulary.mjs";
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	VERDICT_LATE,
	ACTION_SHOW,
	ACTION_NEXT,
	ACTION_PLAY,
	PAGE_SCREEN,
} from "../../consts/game-vocabulary.mjs";
import { collectGame } from "../../features/table/table.mjs";
import { coverStates, buildReviewPosition } from "./review-position.mjs";

const COLLECT_REVIEW_SEED = 11;
const MUST_TAKE = "must-take";

// A review plays a card the mover can spare: one that is neither a service of its list nor a joker, else the first.
export function findSpareCard(table, plays) {
	const list = table.collect.aims[table.turnSeat];
	return (
		plays.find(
			({ id }) =>
				!list.includes(table.cardPlaces[id].service) &&
				table.cardPlaces[id].kind !== JOKER_KIND_ID,
		) ?? plays[0]
	);
}

export function buildCollectReviewPosition(parameters) {
	const state = parameters.get("state") ?? "ready";
	const screen = parameters.get("screen");
	const position = buildReviewPosition(collectGame, parameters, {
		seed: COLLECT_REVIEW_SEED,
	});
	if (screen !== PAGE_SCREEN.end && state === "ready") return position.table;
	while (!position.table.endReason) {
		const play = findSpareCard(position.table, position.actions(ACTION_PLAY));
		if (!play)
			throw new Error(`No Collect card to play in review ${parameters}`);
		const { type, ...fields } = play;
		position.move(type, fields);
		const early = buildEarlyCollectReview(position, state);
		if (early) return early.table;
		const outcome = findReviewOutcome(state);
		position.answer(outcome);
		if (screen !== PAGE_SCREEN.end && state === outcome) return position.table;
		position.move(ACTION_NEXT);
		if (outcome !== VERDICT_RIGHT) continue;
		if (state === MUST_TAKE) return position.table;
		if (!position.table.endReason) position.move("draw");
	}
	if (screen !== PAGE_SCREEN.end)
		throw new Error(`Collect review did not reach ${parameters}`);
	return position.table;
}

function findReviewOutcome(state) {
	if (state === VERDICT_LATE || state === VERDICT_WRONG) return state;
	return VERDICT_RIGHT;
}

function buildEarlyCollectReview(position, state) {
	if (state === "signal30") return { table: position.firstWarning() };
	if (coverStates.includes(state)) return { table: position.cover(state) };
	if (state === STATE_QUESTION) return { table: position.table };
	if (state === "shown") {
		position.move(ACTION_SHOW);
		return { table: position.table };
	}
	return null;
}
