// Answer choices are sampled from the table's replayed random stream.
import { buildShuffledCards } from "../deck/random-draws.mjs";

// A history entry counts only for a card of the area whose history holds it.
export const listAnsweredIds = (cards, areas, histories) => {
	const owner = new Map(
		cards.map((cardRecord) => [cardRecord.id, cardRecord.area]),
	);
	return new Set(
		areas.flatMap((area) =>
			(histories[area] ?? []).filter((id) => owner.get(id) === area),
		),
	);
};

export const selectSampledChoices = (card, random, count) => {
	const remaining = [...card.wrong];
	const wrong = [];
	for (let i = 0; i < count; i++)
		wrong.push(...remaining.splice(Math.floor(random() * remaining.length), 1));
	return buildShuffledCards([...wrong, ...card.right], random);
};

export const hasExactPicks = (picks, right) => {
	return (
		picks.length === right.length && right.every((id) => picks.includes(id))
	);
};
