// Page projections of the validated Forest content.

import { buildAddress } from "../../../shared/addresses/addresses.mjs";
import { buildCatalogueOffer, findSeatRange } from "../../engine/offer.mjs";
import { HOME_ADDRESS } from "../paths.mjs";
import { selectReviewFaces } from "../review-states/review-faces.mjs";
import {
	applyLeftOutCard,
	cards,
	rankFactsByRank,
	readForest,
} from "./content.mjs";
import { config, deck } from "./page-settings.mjs";
import { buildEffectiveRules } from "./rules.mjs";

let forest,
	areaNames,
	ruleBook,
	cardsById,
	artwork,
	ranks,
	rankFields,
	faceIds,
	handFaces;

// A review setting names a card by its identity. One whose card was left out is skipped, and the report names it.
const listReviewCardsThatHold = (file, entries) =>
	entries.filter(([name, id]) => {
		if (cardsById.has(id)) return true;
		applyLeftOutCard({ file, id: name, followed: [`card ${id}`] });
		return false;
	});

const buildPrintedRank = (rank) => {
	const definition = ranks.get(rank);
	if (!definition)
		throw new Error(`Missing Forest rank in config/deck.mjs: ${rank}`);
	return { ...rankFactsByRank.get(rank), ...definition };
};

export const buildPageData = () => {
	if (handFaces) return;
	forest = readForest();
	({ areaNames } = forest);
	ruleBook = buildEffectiveRules(forest.rules);
	cardsById = new Map(forest.cards.map((card) => [card.id, card]));
	artwork = new Map(
		cards.sheet.map((slot) => [slot.suit + slot.rank, slot.art]),
	);
	ranks = new Map(deck.ranks.map((rank) => [rank.rank, rank]));

	rankFields = new Map(
		forest.rules.rank_bands.flatMap(({ band, ranks: bandRanks }) =>
			bandRanks.map((rank, i) => [
				rank,
				`cloudforest/rules.json#rank_bands[band=${band}].ranks[${i}]`,
			]),
		),
	);
	faceIds = selectReviewFaces(
		forest,
		Object.fromEntries(
			listReviewCardsThatHold(
				"config/site.mjs cardReviews.faces",
				Object.entries(config.cardReviews.faces),
			),
		),
	);

	// The visible hands and pile in the two-seat Last card drawing use the existing table positions.
	handFaces = new Map(
		listReviewCardsThatHold(
			"config/site.mjs cardReviews.hand",
			config.cardReviews.hand.map(({ slot, id }) => [slot, id]),
		),
	);
};

export { areaNames, faceIds, forest, ruleBook };

export const buildPrintedCard = (id, authoredSuit) => {
	const cardRecord = cardsById.get(id);
	const page = forest.pages[id];
	const suit = authoredSuit ?? cardRecord.suit;
	const art = artwork.get(suit + cardRecord.rank);
	if (!art)
		throw new Error(
			"Missing Forest artwork for " +
				suit +
				" " +
				cardRecord.rank +
				" (" +
				id +
				")",
		);
	return {
		...cardRecord,
		...buildPrintedRank(cardRecord.rank),
		suit,
		art,
		page,
	};
};

export const findRankFieldPath = (rank) => {
	if (!rankFields.has(rank))
		throw new Error(`Rules book rank bands are missing rank ${rank}`);
	return rankFields.get(rank);
};

export const buildSoupCardAddress = ({ area, service }, pointer) =>
	buildAddress({
		page: `cloudsoup/${area}/${service}/index.html`,
		from: HOME_ADDRESS,
		anchor: pointer,
	});

export const buildHandFace = (slot, written) => {
	const id =
		faceIds[slot.play] ??
		handFaces.get(slot.card) ??
		forest.cards.find(
			(cardRecord) =>
				cardRecord.suit === written.suit && cardRecord.rank === written.rank,
		)?.id;
	return id ? buildPrintedCard(id) : null;
};

export const buildGameCatalogueRow = (gameId, book) => {
	const rule = book.games[gameId];
	const offer = buildCatalogueOffer(rule);
	return {
		dataGame: rule.dataGame,
		isUnavailable: !offer.enabled,
		seats: findSeatRange(rule.seats),
	};
};
