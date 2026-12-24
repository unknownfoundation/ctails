// The review advances Collect through the same legal moves as the live table.
import { JOKER_KIND_ID } from "../engine/deck/deck-vocabulary.mjs";
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../consts/game-vocabulary.mjs";
import { collectGame } from "../features/table/table.mjs";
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
	if (screen !== "end" && state === "ready") return position.table;
	while (!position.table.endReason) {
		const play = findSpareCard(position.table, position.actions("play"));
		if (!play)
			throw new Error("No Collect card to play in review " + parameters);
		const { type, ...fields } = play;
		position.move(type, fields);
		if (state === "signal30") return position.firstWarning();
		if (coverStates.includes(state)) return position.cover(state);
		if (state === STATE_QUESTION) return position.table;
		if (state === "shown") {
			position.move("show");
			return position.table;
		}
		const outcome =
			state === "late"
				? "late"
				: state === VERDICT_WRONG
					? VERDICT_WRONG
					: VERDICT_RIGHT;
		position.answer(outcome);
		if (screen !== "end" && state === outcome) return position.table;
		position.move("next");
		if (outcome !== VERDICT_RIGHT) continue;
		if (state === MUST_TAKE) return position.table;
		if (!position.table.endReason) position.move("draw");
	}
	if (screen !== "end")
		throw new Error("Collect review did not reach " + parameters);
	return position.table;
}
