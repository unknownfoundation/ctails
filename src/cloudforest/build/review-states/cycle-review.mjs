// Walk legal turns to the first occurrence of the requested resting position.
import { KING_KIND } from "../../consts/deck-vocabulary.mjs";
import {
	ACTION_DRAW,
	ACTION_NAME_SUIT,
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_REMOVE,
	PHASE_CHOOSE,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_READY,
	PHASE_REMOVE,
	PHASE_SUIT,
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	ZONE_DECK,
} from "../../consts/game-vocabulary.mjs";
import { countDecksLeft } from "../../engine/count-decks-left.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { findSpareCard } from "./collect-review.mjs";
import { buildReviewPosition } from "./review-position.mjs";

const REVIEW_SEEDS = 64;

const REVIEW_PRESSES = 1000;

export const cycleReviewStates = [
	"must-draw",
	"king-debt",
	"no-deck",
	"deck-shuffled",
	"last-deck",
	"last-round",
];

const isReviewReached = (table, state, position) => {
	switch (state) {
		case "must-draw":
			return table.ladder
				? position.actions(ACTION_DRAW).length > 0
				: table.phase === PHASE_OWING && table.askedThisTurn;
		case "king-debt":
			return table.phase === PHASE_OWING && !table.askedThisTurn;
		case "no-deck":
			return !table.zones[ZONE_DECK].length && table.phase === PHASE_CHOOSE;
		case "deck-shuffled":
			return table.rebuilds > 0;
		case "last-deck":
			return countDecksLeft(table) === 1 && table.zones[ZONE_DECK].length;
		case "last-round":
			return (
				table.finishingRound?.toPlay[0] === table.turnSeat &&
				[PHASE_CHOOSE, PHASE_READY, PHASE_OWING].includes(table.phase)
			);
		default:
			throw new Error(`Unknown review state ${state}`);
	}
};

const applyReviewPress = (position, state) => {
	const tablePosition = position.table;
	// Collect moves its deck only on right answers, so its reviews answer right
	const right =
		["last-round", "king-debt"].includes(state) ||
		Boolean(tablePosition.collect);
	switch (tablePosition.phase) {
		case STATE_QUESTION:
			return position.answer(right ? VERDICT_RIGHT : VERDICT_WRONG);
		case PHASE_CHOOSE: {
			const plays = position.actions(ACTION_PLAY);
			const action =
				plays.find(
					({ id }) =>
						state === "king-debt" &&
						tablePosition.cardPlaces[id].kind === KING_KIND,
				) ??
				plays[0] ??
				position.actions(ACTION_DRAW)[0];
			return position.move(action.type, action);
		}
		case PHASE_READY: {
			// Collect plays a card it can spare
			const plays = position.actions(ACTION_PLAY);
			return position.move(ACTION_PLAY, findSpareCard(tablePosition, plays));
		}
		case PHASE_JUDGED:
			return position.move(ACTION_NEXT);
		case PHASE_REMOVE:
			return position.move(ACTION_REMOVE);
		case PHASE_SUIT:
			return position.move(ACTION_NAME_SUIT);
		case PHASE_OWING:
			return position.move(ACTION_DRAW);
		default:
			throw new Error(`Unknown review phase ${tablePosition.phase}`);
	}
};

export const buildCycleReview = (rule, parameters, cards) => {
	const state = parameters.get(readForestParameterNames().state);
	for (let seed = 0; seed < REVIEW_SEEDS; seed++) {
		const position = buildReviewPosition(rule, parameters, { seed, cards });
		let before = position.table.rebuilds;
		for (
			let press = 0;
			press < REVIEW_PRESSES && !position.table.endReason;
			press++
		) {
			const table = position.table;
			if (
				isReviewReached(table, state, position) &&
				(state !== "deck-shuffled" || table.rebuilds !== before) &&
				position.canRestore()
			)
				return table;
			before = table.rebuilds;
			applyReviewPress(position, state);
		}
	}
	throw new Error(`Could not reach ${rule.id} ${state}`);
};
