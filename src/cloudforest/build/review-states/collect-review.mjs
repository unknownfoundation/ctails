// The review advances Collect through the same legal moves as the live table.

import { JOKER_KIND_ID } from "../../consts/deck-vocabulary.mjs";
import {
	ACTION_DRAW,
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_SHOW,
	PAGE_SCREEN,
	STATE_QUESTION,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../consts/game-vocabulary.mjs";
import { collectGame } from "../../features/table/table.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { buildReviewPosition, readReviewMoment } from "./review-position.mjs";

const COLLECT_REVIEW_SEED = 11;

const findReviewOutcome = (state) => {
	if (state === "time-up") return VERDICT_LATE;
	if (state === VERDICT_WRONG) return VERDICT_WRONG;
	return VERDICT_RIGHT;
};

const buildEarlyCollectReview = (position, { state, pause, secondsLeft }) => {
	if (secondsLeft) return { table: position.warning(secondsLeft) };
	if (pause) return { table: position.cover(pause) };
	if (state === STATE_QUESTION) return { table: position.table };
	if (state === "answer-shown") {
		position.move(ACTION_SHOW);
		return { table: position.table };
	}
	return null;
};

// A review plays a card the mover can spare: one that is neither a service of its list nor a joker, else the first.
export const findSpareCard = (table, plays) => {
	const list = table.collect.aims[table.turnSeat];
	return (
		plays.find(
			({ id }) =>
				!list.includes(table.cardPlaces[id].service) &&
				table.cardPlaces[id].kind !== JOKER_KIND_ID,
		) ?? plays[0]
	);
};

export const buildCollectReviewPosition = (parameters) => {
	const { state, pause, secondsLeft } = readReviewMoment(parameters);
	const screen = parameters.get(readForestParameterNames().screen);
	const position = buildReviewPosition(collectGame, parameters, {
		seed: COLLECT_REVIEW_SEED,
	});
	if (screen !== PAGE_SCREEN.end && state === "your-turn")
		return position.table;
	while (!position.table.endReason) {
		const play = findSpareCard(position.table, position.actions(ACTION_PLAY));
		if (!play)
			throw new Error(`No Collect card to play in review ${parameters}`);
		const { type, ...fields } = play;
		position.move(type, fields);
		const early = buildEarlyCollectReview(position, {
			state,
			pause,
			secondsLeft,
		});
		if (early) return early.table;
		const outcome = findReviewOutcome(state);
		position.answer(outcome);
		if (
			screen !== PAGE_SCREEN.end &&
			(state === outcome || state === "time-up")
		)
			return position.table;
		position.move(ACTION_NEXT);
		if (outcome !== VERDICT_RIGHT) continue;
		if (!position.table.endReason) position.move(ACTION_DRAW);
	}
	if (screen !== PAGE_SCREEN.end)
		throw new Error(`Collect review did not reach ${parameters}`);
	return position.table;
};
