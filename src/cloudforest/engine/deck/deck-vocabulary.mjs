// Rank metadata for the Forest deck.
export const SUITS = Object.freeze(["what", "when", "which", "how"]);
export const JOKER_KIND_ID = "joker";
export const NUMBER_KIND = "number";
export const RANKS = Object.freeze([
	"2",
	"3",
	"4",
	"5",
	"6",
	"7",
	"8",
	"9",
	"10",
	"J",
	"Q",
	"K",
	"A",
]);
export const BANDS = Object.freeze(["low", "middle", "court", "ace"]);
const CREATURES = ["mushroom", "bird", "beast", "tree"];
const RANK_CLASSES = ["number", "number", "court", "ace"];

export function buildRankFactsFromBands(rows) {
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
		ranks.length !== RANKS.length ||
		ranks.some((rank, i) => rank !== RANKS[i])
	)
		fail();
	return new Map(
		rows.flatMap(({ band, ranks }, i) =>
			ranks.map((rank) => [
				rank,
				Object.freeze({
					band,
					creature: CREATURES[i],
					height: RANK_CLASSES[i],
				}),
			]),
		),
	);
}

// Legacy deck exports stored the suit under kind.
export const readCardSuit = (card) => card.suit ?? card.kind;

export const suitWord = (suit) => "suit." + suit;

export function cardChoiceLabel(card, id) {
	if (card.choiceLabels && Object.hasOwn(card.choiceLabels, id))
		return card.choiceLabels[id];
	throw new Error("Missing choice label for " + id + " on " + card.id);
}
