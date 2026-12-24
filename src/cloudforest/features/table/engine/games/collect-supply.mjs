// Collect lists determine which cards a seat can receive in a restricted opening hand.

import { JOKER_KIND_ID } from "../../../../consts/deck-vocabulary.mjs";
import {
	buildIndexedCardPlace,
	buildJokerFaces,
} from "../../../../engine/card-places.mjs";
import {
	buildCollectOpeningSupply,
	calculateCollectSpareCount,
	listCollectIcons,
} from "../../../../engine/collect-opening-supply.mjs";
import { drawOpeningCard } from "../deck/card-deck.mjs";
import { buildShuffledCards } from "../deck/random-draws.mjs";
import { selectIndependentQuestions } from "../questions/evidence-supply.mjs";
import { requireAdmissibleQuestions } from "../questions/question-ledger.mjs";

// The same entry index assigns a difficulty to every printed copy of that service.
const listEntryTypes = (rule) => {
	return Object.entries(rule.targetKitByType).flatMap(([type, count]) =>
		Array(count).fill(type),
	);
};

// Every entry of every list stands in the deck in entryCopies cards; beside them each seat brings spareCardsPerSeat cards
// of services on no list, so a seat's own cards stay a like share of the deck however many seats play.
const buildDeckCards = ({ lists, spares, spareCount, rule }) => {
	const types = listEntryTypes(rule);
	const listed = lists.flatMap((list) =>
		list.flatMap((service, entry) =>
			Array.from({ length: rule.entryCopies }, () => ({
				service,
				type: types[entry],
			})),
		),
	);
	const spare = Array.from({ length: spareCount }, (_value, index) => ({
		service: spares[index % spares.length],
		type: types[index % types.length],
	}));
	return [...listed, ...spare];
};

const buildCollectStock = ({
	lists,
	spares,
	spareCount,
	rule,
	deck,
	random,
}) => {
	const jokers = buildJokerFaces(deck, rule.jokerCount);
	const ranks = Object.entries(deck.rankKinds).filter(
		([kind]) => kind !== JOKER_KIND_ID,
	);
	const buildStockCard = ({ service, type, artId, rank: jokerRank }, index) => {
		if (artId)
			return buildIndexedCardPlace({ rank: jokerRank, artId }, index, deck);
		const choices = ranks
			.filter(([kind]) => deck.difficultyByKind[kind] === type)
			.flatMap(([, values]) => values);
		const rank = choices[Math.floor(random() * choices.length)];
		const suit = deck.playSuits[Math.floor(random() * deck.playSuits.length)];
		return buildIndexedCardPlace(
			{ ...(service && { service }), rank, suit },
			index,
			deck,
		);
	};
	return buildShuffledCards(
		[...buildDeckCards({ lists, spares, spareCount, rule }), ...jokers],
		random,
	).map(buildStockCard);
};

const buildPhysicalRecipe = (inputs) => {
	const { lists, rule } = inputs;
	const stock = buildCollectStock(inputs);
	const hands = lists.map((list) => {
		const allows = rule.restrictOpeningHand
			? (place) => place.kind !== JOKER_KIND_ID && !list.includes(place.service)
			: null;
		return Array.from({ length: rule.handSize }, () =>
			drawOpeningCard(stock, allows),
		);
	});
	return { hands, stock };
};

export const buildCollectSupply = ({
	questions,
	seats,
	rule,
	deck,
	random,
	answered,
}) => {
	const selected = selectIndependentQuestions({ questions, random, answered });
	const icons = buildShuffledCards(listCollectIcons(questions), random);
	const supply = buildCollectOpeningSupply({
		icons,
		seats,
		entries: rule.fixedListEntries,
		rule,
	});
	const { lists, spares } = supply;
	const spareCount = calculateCollectSpareCount(rule, seats);
	// A spare shows a service on no list if the selected areas have one.
	const recipe = buildPhysicalRecipe({
		lists,
		spares: spares.length ? spares : [undefined],
		spareCount,
		rule,
		deck,
		random,
	});
	const ledger = requireAdmissibleQuestions(
		selected.map(({ id, area, band, service, rests_on }) => ({
			id,
			area,
			band,
			service,
			rests_on,
		})),
	);
	return { recipe, lists, ledger };
};
