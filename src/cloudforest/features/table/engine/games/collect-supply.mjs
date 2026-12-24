// Collect lists determine which cards a seat can receive in a restricted opening hand.
import {
	listCollectIcons,
	buildCollectOpeningSupply,
	calculateSavedSpareCount,
} from "../../../../engine/collect-opening-supply.mjs";
import { JOKER_KIND_ID } from "../../../../engine/deck/deck-vocabulary.mjs";
import { createCardPlace } from "../deck/card-places.mjs";
import { takeOpeningCard } from "../deck/card-deck.mjs";
import { shuffleCards } from "../deck/random-draws.mjs";
import { independentQuestions } from "../questions/evidence-supply.mjs";
import { admitQuestions } from "../questions/question-ledger.mjs";
const COLLECT_HARD = "hard";

export function prepareCollect({
	questions,
	seats,
	rule,
	deck,
	random,
	answered,
	replaying,
}) {
	const selected = independentQuestions(questions, random, answered);
	const icons = shuffleCards(listCollectIcons(questions), random);
	const supply = buildCollectOpeningSupply({
		icons,
		seats,
		entries: rule.fixedListEntries,
		rule,
	});
	if (!supply || (supply.needsMoreSpares && !replaying)) return null;
	const { lists, spares, needsMoreSpares } = supply;
	const spareCount = needsMoreSpares
		? calculateSavedSpareCount(rule, seats)
		: seats * rule.spareCardsPerSeat;
	// A spare shows a service on no list if the selected areas have one.
	const recipe = buildPhysicalRecipe({
		lists,
		spares: spares.length ? spares : [undefined],
		spareCount,
		rule,
		deck,
		random,
	});
	const ledger = admitQuestions(
		selected.map(({ id, area, band, service, rests_on }) => ({
			id,
			area,
			band,
			service,
			rests_on,
		})),
	);
	return { recipe, lists, ledger };
}

// The same entry index assigns a difficulty to every printed copy of that service.
function listEntryTypes(rule) {
	return Object.entries(rule.targetKitByType).flatMap(([type, count]) =>
		Array(count).fill(type),
	);
}

// Every entry of every list stands in the deck in entryCopies cards; beside them each seat brings spareCardsPerSeat cards
// of services on no list, so a seat's own cards stay a like share of the deck however many seats play.
function buildDeckCards({ lists, spares, spareCount, rule }) {
	const types = listEntryTypes(rule);
	const listed = lists.flatMap((list) =>
		list.flatMap((service, entry) =>
			Array.from({ length: rule.entryCopies }, () => ({
				service,
				type: types[entry],
			})),
		),
	);
	const spare = Array.from({ length: spareCount }, (_, index) => ({
		service: spares[index % spares.length],
		type: types[index % types.length],
	}));
	return [...listed, ...spare];
}

function printCollectStock({ lists, spares, spareCount, rule, deck, random }) {
	const jokers = deck.jokerPictureIds
		.slice(0, rule.jokerCount)
		.map((artId) => ({ type: COLLECT_HARD, artId }));
	const ranks = Object.entries(deck.rankKinds).filter(
		([kind]) => kind !== JOKER_KIND_ID,
	);
	function print({ service, type, artId }, index) {
		const id = "place-" + index;
		if (artId)
			return createCardPlace(
				{ id, rank: deck.rankKinds.joker[0], artId },
				deck,
			);
		const choices = ranks
			.filter(([kind]) => deck.difficultyByKind[kind] === type)
			.flatMap(([, values]) => values);
		const rank = choices[Math.floor(random() * choices.length)];
		const suit = deck.playSuits[Math.floor(random() * deck.playSuits.length)];
		return createCardPlace(
			{ id, ...(service && { service }), rank, suit },
			deck,
		);
	}
	return shuffleCards(
		[...buildDeckCards({ lists, spares, spareCount, rule }), ...jokers],
		random,
	).map(print);
}

function buildPhysicalRecipe(inputs) {
	const { lists, rule } = inputs;
	const stock = printCollectStock(inputs);
	const hands = lists.map((list) => {
		const allows = rule.restrictOpeningHand
			? (place) => place.kind !== JOKER_KIND_ID && !list.includes(place.service)
			: null;
		return Array.from({ length: rule.handSize }, () =>
			takeOpeningCard(stock, allows),
		);
	});
	return { hands, stock };
}
