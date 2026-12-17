// Page projections of the validated Forest content.
import { buildAddress } from "../../shared/addresses/addresses.mjs";
import { readForest, CARDS, rankFactsByRank } from "./content.mjs";
import { requireWrongChoices } from "../engine/questions/choice-sampling.mjs";
import { buildEffectiveRules } from "./rules.mjs";
import { readCardSuit } from "../engine/deck/deck-vocabulary.mjs";
import { buildCatalogueOffer, findSeatRange } from "../engine/offer.mjs";
import { selectReviewFaces } from "./review-faces.mjs";
import { CONFIG, DECK } from "./page-settings.mjs";

let forest,
	areaNames,
	ruleBook,
	cardsById,
	artwork,
	ranks,
	rankFields,
	faceIds,
	handFaces;

export function initializePageData() {
	if (handFaces) return;
	forest = readForest();
	({ areaNames } = forest);
	ruleBook = buildEffectiveRules(forest.rules);
	for (const card of forest.cards)
		requireWrongChoices(card, ruleBook.shared.wrongChoiceCount);
	cardsById = new Map(forest.cards.map((card) => [card.id, card]));
	artwork = new Map(
		CARDS.sheet.map((slot) => [slot.suit + slot.rank, slot.art]),
	);
	ranks = new Map(DECK.ranks.map((rank) => [rank.rank, rank]));

	rankFields = new Map(
		forest.rules.rank_bands.flatMap(({ band, ranks }) =>
			ranks.map((rank, i) => [
				rank,
				"cloudforest/rules.json#rank_bands[band=" + band + "].ranks[" + i + "]",
			]),
		),
	);
	faceIds = selectReviewFaces(forest, CONFIG.cardReviews.faces);

	// The visible hands and pile in the two-seat Last card drawing use the existing table positions.
	handFaces = new Map(
		CONFIG.cardReviews.hand.map(({ slot, id }) => [slot, id]),
	);
}

export { areaNames, faceIds, forest, ruleBook };

export function buildPrintedRank(rank) {
	const definition = ranks.get(rank);
	if (!definition)
		throw new Error("Missing Forest rank in config/deck.mjs: " + rank);
	return { ...rankFactsByRank.get(rank), ...definition };
}

export function buildPrintedCard(id, authoredSuit) {
	const cardRecord = cardsById.get(id);
	if (!cardRecord) throw new Error("Missing Forest review card " + id);
	const page = forest.pages[id];
	if (!page) throw new Error("Missing Forest page for " + id);
	const suit = authoredSuit ?? readCardSuit(cardRecord);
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
}

export function findRankFieldPath(rank) {
	if (!rankFields.has(rank))
		throw new Error("Rules book rank bands are missing rank " + rank);
	return rankFields.get(rank);
}
export const buildSoupCardAddress = ({ area, service }, pointer = null) =>
	buildAddress({
		page: "cloudsoup/" + area + "/" + service + "/index.html",
		from: "cloudforest/index.html",
		anchor: pointer,
	});

export function buildHandFace(slot, written) {
	const id =
		faceIds[slot.play] ??
		handFaces.get(slot.card) ??
		forest.cards.find(
			(c) => readCardSuit(c) === written.suit && c.rank === written.rank,
		)?.id;
	return id ? buildPrintedCard(id) : null;
}

export function prepareGameCatalogueRow(gameId, book, cards) {
	const rule = book.games[gameId];
	const offer = buildCatalogueOffer(rule, cards);
	return {
		dataGame: rule.dataGame,
		isUnavailable: !offer.enabled || !offer.capable,
		seats: findSeatRange(rule.seats),
	};
}
