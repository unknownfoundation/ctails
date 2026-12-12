// Walk legal turns to the first occurrence of the requested resting position.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../engine/game-vocabulary.mjs";
import { spareCard } from "./collect-review.mjs";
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

export function buildCycleReview(rule, params, cards) {
	const state = params.get("state");
	for (let seed = 0; seed < REVIEW_SEEDS; seed++) {
		const position = buildReviewPosition(rule, params, { seed, cards });
		let before = position.table.rebuilds;
		for (
			let press = 0;
			press < REVIEW_PRESSES && !position.table.endReason;
			press++
		) {
			const table = position.table;
			if (
				reachedReview(table, state, position) &&
				(state !== "shuffle" || table.rebuilds !== before) &&
				position.canRestore()
			)
				return table;
			before = table.rebuilds;
			reviewPress(position, state);
		}
	}
	throw new Error("Could not reach " + rule.id + " " + state);
}

function reachedReview(table, state, position) {
	switch (state) {
		case "must-take":
			return table.ladder
				? position.actions("draw").length > 0
				: table.phase === "owing" && table.askedThisTurn;
		case "king-take":
			return table.phase === "owing" && !table.askedThisTurn;
		case "no-deck":
			return !table.zones.deck.length && table.phase === "choose";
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
				["choose", "ready", "owing"].includes(table.phase)
			);
		default:
			throw new Error("Unknown review state " + state);
	}
}

function reviewPress(position, state) {
	const t = position.table;
	// Collect moves its deck only on right answers, so its reviews answer right
	const right =
		["round-finishing", "king-take"].includes(state) || Boolean(t.collect);
	switch (t.phase) {
		case STATE_QUESTION:
			return position.answer(right ? VERDICT_RIGHT : VERDICT_WRONG);
		case "choose": {
			const plays = position.actions("play");
			const action =
				plays.find(
					({ id }) => state === "king-take" && t.cardPlaces[id].kind === "king",
				) ??
				plays[0] ??
				position.actions("draw")[0];
			return position.move(action.type, action);
		}
		case "ready": {
			// Collect plays a card it can spare
			const plays = position.actions("play");
			return position.move("play", spareCard(t, plays));
		}
		case "judged":
			return position.move("next");
		case "remove":
			return position.move("remove");
		case "suit":
			return position.move("nameSuit");
		case "owing":
			return position.move("draw");
		default:
			throw new Error("Unknown review phase " + t.phase);
	}
}
