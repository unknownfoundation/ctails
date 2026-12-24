import { VERDICT_RIGHT } from "../../../consts/game-vocabulary.mjs";
import {
	buildPlaces,
	buildMissedCardRow,
	buildRankedReportRows,
} from "./table-rank.mjs";
import { buildMergedMisses } from "./questions/answer-counts.mjs";

export function buildTableReport({
	table,
	reason,
	game,
	card,
	usesPlaces,
	firstPlace,
}) {
	const misses = usesPlaces
		? buildMergedMisses(table.earlierMisses, table.results)
		: table.results.filter((row) => row.outcome !== VERDICT_RIGHT);
	const standings = usesPlaces
		? buildRankedReportRows(table, game)
		: buildPlaces(game.standings(table), firstPlace).map((row) => ({
				...row,
				...table.answerCounts[row.seat],
				turnMs: table.seatTimes[row.seat],
			}));
	return {
		reason,
		completedTurns: table.completedTurns,
		activeMs: table.activeMs,
		places: standings,
		misses: misses.map((miss) => buildMissedCardRow(miss, card(miss.id))),
	};
}
