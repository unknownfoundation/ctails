// Printed suits and question suits share their sign and colour on the table and in the rules.
import { deck } from "./page-settings.mjs";
import { forest } from "./page-data.mjs";
import { rankFactsByRank } from "./content.mjs";
import {
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../engine/deck/deck-vocabulary.mjs";
import { calculateFlashPoints } from "../../features/table/table.mjs";

const printedQuestionSuits = {
	cone: "what",
	leaf: "how",
	acorn: "when",
	mushroom: "which",
};
const COURT_BAND = "court";
const LIST_EXAMPLE_ICONS = 2;
let exampleAreas, courtKinds, effectKinds;

export function startRuleExamples() {
	exampleAreas = Object.entries(forest.areaNames)
		.slice(0, deck.playSuits.length)
		.map(([id, name]) => ({ id, name }));
	courtKinds = Object.keys(deck.rankKinds).filter((kind) =>
		deck.rankKinds[kind].some(
			(rank) => rankFactsByRank.get(rank)?.band === COURT_BAND,
		),
	);
	effectKinds = Object.keys(deck.rankKinds).filter(
		(kind) => kind !== JOKER_KIND_ID && kind !== NUMBER_KIND,
	);
}

export { courtKinds, effectKinds };

export function findExampleArea(index) {
	return exampleAreas[index % exampleAreas.length];
}

export function listRuleServiceExamples() {
	const examples = [];
	const services = new Set();
	for (const record of forest.cards) {
		if (examples.length === LIST_EXAMPLE_ICONS) break;
		if (!record.hasServiceIcon || services.has(record.service)) continue;
		services.add(record.service);
		examples.push(record);
	}
	if (examples.length < LIST_EXAMPLE_ICONS)
		throw new Error(
			"Collect rules: no " +
				LIST_EXAMPLE_ICONS +
				" services with an icon to draw",
		);
	return examples;
}

export function findCollectCardExample() {
	const record = forest.cards.find((card) => card.hasServiceIcon);
	if (!record) throw new Error("Collect: no card with a service icon to draw");
	return record;
}

export function buildFlashCardExample(rule, band, suit) {
	const record = forest.cards.find(
		(card) =>
			card.band === band &&
			(suit === undefined || card.suit === printedQuestionSuits[suit]),
	);
	if (!record)
		throw new Error(
			suit === undefined
				? "Flash rules: no " + band + " card to draw"
				: "Flash: no " + band + " card in the " + suit + " suit",
		);
	return { record, band, worth: calculateFlashPoints(record, rule) };
}
