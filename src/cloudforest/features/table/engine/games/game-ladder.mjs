// The rung changes when the verdict is given and stays within the chosen height.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	PHASE_CHOOSE,
	PHASE_SHOWN,
	PHASE_JUDGED,
	END_DECKS_SPENT,
} from "../../../../consts/game-vocabulary.mjs";
import { buildSeatRankings } from "../table-rank.mjs";
const LADDER_SIMPLE_TYPE = "simple";
const LADDER_MIDDLE_TYPE = "middle";

export function findLadderWeight(place, rule) {
	switch (place.type) {
		case LADDER_SIMPLE_TYPE:
			return rule.numberWeight;
		case LADDER_MIDDLE_TYPE:
			return rule.courtWeight;
		case "hard":
			return rule.aceWeight;
		default:
			throw new Error(`Invalid Ladder card type ${place.type}`);
	}
}

export function buildLadderGame({
	gameIds: game,
	findClockwiseSeat,
	buildRankedSupply,
}) {
	const NEXT_SEAT = 1;

	function buildInitialRungs(seats, base) {
		return Object.fromEntries(seats.map(({ id }) => [id, base]));
	}

	function calculateRungAfterAnswer({ before, weight, outcome, base, top }) {
		return outcome === VERDICT_RIGHT
			? Math.min(top, before + weight)
			: Math.max(base, before - weight);
	}

	function buildRungStep({ table, id, seat, outcome }) {
		const rule = table.rules.game;
		const before = table.ladder.rungs[seat];
		const after = calculateRungAfterAnswer({
			before,
			weight: findLadderWeight(table.cardPlaces[id], rule),
			outcome,
			base: rule.base,
			top: rule.base + table.height,
		});
		return [{ kind: "rung", seat, delta: after - before }];
	}

	return Object.freeze({
		id: game.ladder,
		phases: [PHASE_CHOOSE, STATE_QUESTION, PHASE_SHOWN, PHASE_JUDGED],
		endReasons: ["top", END_DECKS_SPENT],
		prepare: buildRankedSupply,
		deal(table, play) {
			table.ladder = {
				rungs: buildInitialRungs(table.seats, table.rules.game.base),
				rungsBeforeRetained: buildInitialRungs(
					table.seats,
					table.rules.game.base,
				),
			};
			play.dealRankedDeck();
		},
		fits: () => true,
		keepsOnRebuild: () => [],
		hit: (table, id, seat) =>
			buildRungStep({ table, id, seat, outcome: VERDICT_RIGHT }),
		miss: (table, id, seat) =>
			buildRungStep({ table, id, seat, outcome: VERDICT_WRONG }),
		applyVerdict(table, row) {
			const [step] = buildRungStep({
				table,
				id: row.placeId,
				seat: row.seat,
				outcome: row.outcome,
			});
			table.ladder.rungs[row.seat] += step.delta;
			row.delta = step.delta;
		},
		nextSeat: (table, seat) => findClockwiseSeat(table, seat, NEXT_SEAT),
		wins: (table) =>
			table.ladder.rungs[table.turnSeat] ===
			table.rules.game.base + table.height
				? [table.turnSeat]
				: [],
		rank: (table) =>
			buildSeatRankings(table, (seat) => table.ladder.rungs[seat]),
		applyRetainedVerdictTotals(table, retired) {
			// Replay of retained verdicts starts at the rungs reached by discarded answers.
			for (const { seat, delta } of retired)
				table.ladder.rungsBeforeRetained[seat] += delta;
		},
		isGamePositionValid(table) {
			const ladderPosition = table.ladder,
				rule = table.rules.game,
				top = rule.base + table.height;
			const rungs = { ...ladderPosition?.rungsBeforeRetained };
			if (
				!ladderPosition?.rungs ||
				Object.keys(ladderPosition).length !== 2 ||
				[ladderPosition.rungs, rungs].some(
					(values) =>
						Object.keys(values).length !== table.seats.length ||
						table.seats.some(
							({ id }) =>
								!Number.isInteger(values[id]) ||
								values[id] < rule.base ||
								values[id] > top,
						),
				)
			)
				return false;
			if (
				!table.ledger.discarded &&
				Object.values(rungs).some((value) => value !== rule.base)
			)
				return false;
			for (const { seat, placeId, delta, outcome } of table.results) {
				const after = calculateRungAfterAnswer({
					before: rungs[seat],
					weight: findLadderWeight(table.cardPlaces[placeId], rule),
					outcome,
					base: rule.base,
					top,
				});
				if (after - rungs[seat] !== delta) return false;
				rungs[seat] = after;
			}
			return table.seats.every(
				({ id }) => ladderPosition.rungs[id] === rungs[id],
			);
		},
	});
}
