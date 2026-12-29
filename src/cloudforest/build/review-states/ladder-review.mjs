// Registered Ladder scenes come from legal hands, turns and verdicts.

import { ACE_KIND, NUMBER_KIND } from "../../consts/deck-vocabulary.mjs";
import {
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_SHOW,
	PAGE_SCREEN,
	ANSWER_MODE_ALOUD,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../consts/game-vocabulary.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { maximumSeats } from "../content/page-settings.mjs";
import { ladderGame } from "./deferred-games.mjs";
import { buildReviewPosition, readReviewMoment } from "./review-position.mjs";

const HAND_SEED = 3;

const REVIEW_SEED_LIMIT = 64;

const hasOpeningAce = (position) => {
	return position
		.actions(ACTION_PLAY)
		.some(({ id }) => position.table.cardPlaces[id].kind === ACE_KIND);
};

const buildOpeningLadderReview = (parameters, state) => {
	let position = buildReviewPosition(ladderGame, parameters, {
		seed: HAND_SEED,
	});
	if (state === "rung-down" && position.table.seats.length === maximumSeats) {
		for (
			let seed = 0;
			seed < REVIEW_SEED_LIMIT && !hasOpeningAce(position);
			seed++
		) {
			position = buildReviewPosition(ladderGame, parameters, { seed });
		}
	}
	return position;
};

export const buildLadderReviewPosition = (parameters) => {
	const names = readForestParameterNames();
	const { state, pause, secondsLeft } = readReviewMoment(parameters);
	const position = buildOpeningLadderReview(parameters, state);
	const { move, answer } = position;
	const playReviewCard = (kind) => {
		const selected = position
			.actions(ACTION_PLAY)
			.find(({ id }) => position.table.cardPlaces[id].kind === kind);
		if (!selected && kind)
			throw new Error(`No ${kind} in Ladder review ${parameters}`);
		move(ACTION_PLAY, selected ? { id: selected.id } : {});
	};
	const applyCompleteReviewTurn = (outcome, kind) => {
		playReviewCard(kind);
		answer(outcome);
		move(ACTION_NEXT);
	};
	if (parameters.get(names.screen) === PAGE_SCREEN.end) {
		while (!position.table.endReason) applyCompleteReviewTurn(VERDICT_RIGHT);
		return position.table;
	}
	if (state === "your-turn") return position.table;
	const startsAboveBase =
		state === "rung-down" ||
		(state === "answer-shown" &&
			parameters.get(names.answers) === ANSWER_MODE_ALOUD &&
			parameters.get(names.seats) === "3");
	if (startsAboveBase) {
		applyCompleteReviewTurn(VERDICT_RIGHT, NUMBER_KIND);
		for (const _seat of position.table.seats.slice(1))
			applyCompleteReviewTurn(VERDICT_WRONG);
	}
	const rungChange = startsAboveBase || state === "rung-up";
	const clampedMiss =
		state === "rung-down" && position.table.seats.length === maximumSeats;
	const resolvePickKind = () => {
		if (clampedMiss) {
			return ACE_KIND;
		}
		if (rungChange) {
			return NUMBER_KIND;
		}
	};
	playReviewCard(resolvePickKind());
	if (secondsLeft) return position.warning(secondsLeft);
	if (pause) return position.cover(pause);
	if (state === "rung-up") answer(VERDICT_RIGHT);
	if (state === "rung-down" || state === "rung-same") answer(VERDICT_WRONG);
	if (state === "time-up") answer(VERDICT_LATE);
	if (state === "answer-shown") move(ACTION_SHOW);
	return position.table;
};
