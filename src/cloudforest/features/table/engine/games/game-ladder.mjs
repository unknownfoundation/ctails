// The rung changes when the verdict is given and stays within the chosen height.
import {
	DIFFICULTY_HARD,
	DIFFICULTY_MIDDLE,
	DIFFICULTY_SIMPLE,
} from "../../../../consts/deck-vocabulary.mjs";
import {
	END_DECKS_SPENT,
	END_TOP,
	GAME,
	VERDICT_RIGHT,
} from "../../../../consts/game-vocabulary.mjs";
import { calculateTopRung } from "../../../../engine/calculate-top-rung.mjs";
import { findClockwiseSeat } from "../hands.mjs";
import { buildRankedSupply } from "../questions/ranked-supply.mjs";
import { buildSeatRankings } from "../table-rank.mjs";

const buildInitialRungs = (seats, base) => {
	return Object.fromEntries(seats.map(({ id }) => [id, base]));
};

const calculateRungAfterAnswer = ({ before, weight, outcome, base, top }) => {
	return outcome === VERDICT_RIGHT
		? Math.min(top, before + weight)
		: Math.max(base, before - weight);
};

export const findLadderWeight = (place, rule) => {
	switch (place.type) {
		case DIFFICULTY_SIMPLE:
			return rule.numberWeight;
		case DIFFICULTY_MIDDLE:
			return rule.courtWeight;
		case DIFFICULTY_HARD:
			return rule.aceWeight;
		default:
			throw new Error(`Invalid Ladder card type ${place.type}`);
	}
};

const buildRungStep = ({ tablePosition, id, seat, outcome }) => {
	const rule = tablePosition.rules.game;
	const before = tablePosition.ladder.rungs[seat];
	const after = calculateRungAfterAnswer({
		before,
		weight: findLadderWeight(tablePosition.cardPlaces[id], rule),
		outcome,
		base: rule.base,
		top: calculateTopRung(tablePosition),
	});
	return [{ kind: "rung", seat, delta: after - before }];
};

export const buildLadderGame = () => {
	return Object.freeze({
		id: GAME.ladder,
		endReasons: [END_TOP, END_DECKS_SPENT],
		prepare: buildRankedSupply,
		deal(tablePosition, play) {
			tablePosition.ladder = {
				rungs: buildInitialRungs(
					tablePosition.seats,
					tablePosition.rules.game.base,
				),
			};
			play.dealRankedDeck();
		},
		fits: () => true,
		keepsOnRebuild: () => [],
		applyVerdict(tablePosition, row) {
			const [step] = buildRungStep({
				tablePosition,
				id: row.placeId,
				seat: row.seat,
				outcome: row.outcome,
			});
			tablePosition.ladder.rungs[row.seat] += step.delta;
			row.delta = step.delta;
		},
		nextSeat: (tablePosition, seat) =>
			findClockwiseSeat(
				tablePosition,
				seat,
				tablePosition.rules.shared.turnStep,
			),
		wins: (tablePosition) =>
			tablePosition.ladder.rungs[tablePosition.turnSeat] ===
			calculateTopRung(tablePosition)
				? [tablePosition.turnSeat]
				: [],
		rank: (tablePosition) =>
			buildSeatRankings(
				tablePosition,
				(seat) => tablePosition.ladder.rungs[seat],
			),
	});
};
