// Printed suits and question suits share their sign and colour on the table and in the rules.

import {
	COURT_BAND,
	JOKER_KIND_ID,
	NUMBER_KIND,
} from "../../consts/deck-vocabulary.mjs";
import { buildIndexedCardPlace } from "../../engine/card-places.mjs";
import { calculateFlashPoints } from "../../features/table/table.mjs";
import { rankFactsByRank } from "./content.mjs";
import { forest } from "./page-data.mjs";
import { deck } from "./page-settings.mjs";

const LIST_EXAMPLE_ICONS = 2;

let exampleAreas, courtKinds, effectKinds;

export const readRuleExamples = () => {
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
};

export { courtKinds, effectKinds };

export const findExampleArea = (index) => {
	return exampleAreas[index % exampleAreas.length];
};

export const listRuleServiceExamples = () => {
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
};

export const findCollectCardExample = () => {
	const record = forest.cards.find((card) => card.hasServiceIcon);
	if (!record) throw new Error("Collect: no card with a service icon to draw");
	return record;
};

export const buildFlashCardExample = ({ rule, band, suit, deck: settings }) => {
	const record = forest.cards.find(
		(card) =>
			card.band === band &&
			(suit === undefined ||
				card.suit === settings.questionSuitByPrintedSuit[suit]),
	);
	if (!record)
		throw new Error(
			suit === undefined
				? `Flash rules: no ${band} card to draw`
				: `Flash: no ${band} card in the ${suit} suit`,
		);
	const { type } = buildIndexedCardPlace(
		{ rank: record.rank, suit },
		0,
		settings,
	);
	return { record, band, type, worth: calculateFlashPoints(record, rule) };
};
