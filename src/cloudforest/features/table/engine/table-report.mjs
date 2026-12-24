import { VERDICT_RIGHT } from "../../../consts/game-vocabulary.mjs";
import { buildMergedMisses } from "./questions/answer-counts.mjs";
import { buildMissedCardRow, buildTableStandings } from "./table-rank.mjs";

export const buildTableReport = ({
	tablePosition,
	reason,
	game,
	card,
	usesPlaces,
}) => {
	const misses = usesPlaces
		? buildMergedMisses(tablePosition.earlierMisses, tablePosition.results)
		: tablePosition.results.filter((row) => row.outcome !== VERDICT_RIGHT);
	const rows = buildTableStandings(tablePosition, game);
	const standings = game.rank
		? rows
		: rows.map((row) => ({
				...row,
				...tablePosition.answerCounts[row.seat],
				turnMs: tablePosition.seatTimes[row.seat],
			}));
	return {
		reason,
		completedTurns: tablePosition.completedTurns,
		activeMs: tablePosition.activeMs,
		places: standings,
		misses: misses.map((miss) => buildMissedCardRow(miss, card(miss.id))),
	};
};
