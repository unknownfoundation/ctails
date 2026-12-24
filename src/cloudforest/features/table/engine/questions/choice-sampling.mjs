// Answer choices are sampled from the table's replayed random stream.
import {
	VERDICT_LATE,
	ANSWERS_PICK,
} from "../../../../consts/game-vocabulary.mjs";
import { requireWrongChoices } from "./choice-supply.mjs";
import { buildShuffledCards } from "../deck/random-draws.mjs";

// A history entry counts only for a card of the area whose history holds it.
export function listAnsweredIds(cards, areas, histories) {
	const owner = new Map(
		cards.map((cardRecord) => [cardRecord.id, cardRecord.area]),
	);
	return new Set(
		areas.flatMap((area) =>
			(histories[area] ?? []).filter((id) => owner.get(id) === area),
		),
	);
}

export function selectSampledChoices(card, random, count) {
	requireWrongChoices(card, count);
	if (card.right.length !== 1 && card.choiceVersion !== 2)
		throw new Error(`Unsupported choice version for ${card.id}`);
	const ids = [...card.right, ...card.wrong];
	if (
		!card.right.length ||
		ids.some((id) => typeof id !== "string" || !id) ||
		new Set(ids).size !== ids.length
	) {
		throw new Error(`Invalid choice IDs for ${card.id}`);
	}
	const remaining = [...card.wrong];
	const wrong = [];
	for (let i = 0; i < count; i++)
		wrong.push(...remaining.splice(Math.floor(random() * remaining.length), 1));
	return buildShuffledCards([...wrong, ...card.right], random);
}

export function hasExactPicks(picks, right) {
	return (
		picks.length === right.length && right.every((id) => picks.includes(id))
	);
}

export function isVerdictConsistentWithPicks({ way, row, card, rightVerdict }) {
	if (way !== ANSWERS_PICK || row.outcome === VERDICT_LATE)
		return row.picks.length === 0;
	const { right } = card(row.id);
	return (
		row.picks.length === right.length &&
		hasExactPicks(row.picks, right) === (row.outcome === rightVerdict)
	);
}
