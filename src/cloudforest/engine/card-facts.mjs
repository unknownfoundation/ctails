// Rank metadata for the Forest deck.
import {
	ACE_KIND,
	BANDS,
	COURT_BAND,
	NUMBER_KIND,
} from "../consts/deck-vocabulary.mjs";

const rankClasses = [NUMBER_KIND, NUMBER_KIND, COURT_BAND, ACE_KIND];

const requireValidRankBands = () => {
	throw new Error("Rank bands must assign each known rank once in band order");
};

export const buildRankFactsFromBands = (rows, deck) => {
	if (
		!Array.isArray(rows) ||
		rows.length !== BANDS.length ||
		rows.some(
			(row, i) =>
				row?.band !== BANDS[i] ||
				!Array.isArray(row.ranks) ||
				!row.ranks.length,
		)
	)
		requireValidRankBands();
	const ranks = rows.flatMap(({ ranks: bandRanks }) => bandRanks);
	if (
		ranks.length !== deck.ranks.length ||
		ranks.some((rank, i) => rank !== deck.ranks[i].rank)
	)
		requireValidRankBands();
	return new Map(
		rows.flatMap(({ band, ranks: bandRanks }, i) =>
			bandRanks.map((rank) => [
				rank,
				Object.freeze({
					band,
					creature: deck.creatures[i].creature,
					height: rankClasses[i],
				}),
			]),
		),
	);
};
