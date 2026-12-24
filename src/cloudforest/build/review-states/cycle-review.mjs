// Walk legal turns to the first occurrence of the requested resting position.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	PHASE_CHOOSE,
	PHASE_READY,
	PHASE_JUDGED,
	PHASE_OWING,
	PHASE_REMOVE,
	PHASE_SUIT,
	ACTION_NEXT,
	ACTION_REMOVE,
	ACTION_PLAY,
} from "../../consts/game-vocabulary.mjs";
import { findSpareCard } from "./collect-review.mjs";
import { buildReviewPosition } from "./review-position.mjs";

const REVIEW_SEEDS = 64;
const REVIEW_PRESSES = 1000;
export const cycleReviewStates = [
	"must-take",
	"king-take",
	"no-deck",
	"shuffle",
	"last-deck",
	"round-finishing",
];

export function buildCycleReview(rule, parameters, cards) {
	const state = parameters.get("state");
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
				(state !== "shuffle" || table.rebuilds !== before) &&
				position.canRestore()
			)
				return table;
			before = table.rebuilds;
			applyReviewPress(position, state);
		}
	}
	throw new Error("Could not reach " + rule.id + " " + state);
}

function isReviewReached(table, state, position) {
	switch (state) {
		case "must-take":
			return table.ladder
				? position.actions("draw").length > 0
				: table.phase === PHASE_OWING && table.askedThisTurn;
		case "king-take":
			return table.phase === PHASE_OWING && !table.askedThisTurn;
		case "no-deck":
			return !table.zones.deck.length && table.phase === PHASE_CHOOSE;
		case "shuffle":
			return table.rebuilds > 0;
		case "last-deck":
			return (
				table.rules.game.deckRebuildLimit - table.rebuilds === 1 &&
				table.zones.deck.length
			);
		case "round-finishing":
			return (
				table.finishingRound?.toPlay[0] === table.turnSeat &&
				[PHASE_CHOOSE, PHASE_READY, PHASE_OWING].includes(table.phase)
			);
		default:
			throw new Error("Unknown review state " + state);
	}
}

function applyReviewPress(position, state) {
	const tablePosition = position.table;
	// Collect moves its deck only on right answers, so its reviews answer right
	const right =
		["round-finishing", "king-take"].includes(state) ||
		Boolean(tablePosition.collect);
	switch (tablePosition.phase) {
		case STATE_QUESTION:
			return position.answer(right ? VERDICT_RIGHT : VERDICT_WRONG);
		case PHASE_CHOOSE: {
			const plays = position.actions(ACTION_PLAY);
			const action =
				plays.find(
					({ id }) =>
						state === "king-take" &&
						tablePosition.cardPlaces[id].kind === "king",
				) ??
				plays[0] ??
				position.actions("draw")[0];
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
			return position.move("nameSuit");
		case PHASE_OWING:
			return position.move("draw");
		default:
			throw new Error("Unknown review phase " + tablePosition.phase);
	}
}
