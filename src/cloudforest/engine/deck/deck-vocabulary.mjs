// Rank metadata for the Forest deck.
export const JOKER_KIND_ID = "joker";
export const NUMBER_KIND = "number";
export const BANDS = Object.freeze(["low", "middle", "court", "ace"]);
const RANK_CLASSES = ["number", "number", "court", "ace"];

export function buildRankFactsFromBands(rows, deck) {
	const fail = () => {
		throw new Error(
			"Rank bands must assign each known rank once in band order",
		);
	};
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
		fail();
	const ranks = rows.flatMap(({ ranks }) => ranks);
	if (
		ranks.length !== deck.ranks.length ||
		ranks.some((rank, i) => rank !== deck.ranks[i].rank)
	)
		fail();
	return new Map(
		rows.flatMap(({ band, ranks }, i) =>
			ranks.map((rank) => [
				rank,
				Object.freeze({
					band,
					creature: deck.creatures[i].creature,
					height: RANK_CLASSES[i],
				}),
			]),
		),
	);
}

// Legacy deck exports stored the suit under kind.
export const readCardSuit = (card) => card.suit ?? card.kind;

export function cardChoiceLabel(card, id) {
	if (card.choiceLabels && Object.hasOwn(card.choiceLabels, id))
		return card.choiceLabels[id];
	throw new Error("Missing choice label for " + id + " on " + card.id);
}
