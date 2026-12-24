// Physical faces survive a shuffle. A question belongs to one stay in a hand.
import { countDecksLeft } from "../../../../engine/count-decks-left.mjs";

import { JOKER_KIND_ID } from "../../../../consts/deck-vocabulary.mjs";
import {
	END_DECKS_SPENT,
	EVENT_CARD_DEALT,
	EVENT_DEALT,
	EVENT_DECK_EMPTIED,
	EVENT_REBUILT,
	PHASE_CHOOSE,
	PHASE_OWING,
	ZONE_DECK,
	ZONE_PILE,
} from "../../../../consts/game-vocabulary.mjs";
import {
	buildIndexedCardPlace,
	buildJokerFaces,
} from "../../../../engine/card-places.mjs";
import { formatHandZone, listSeatsFromStarter } from "../hands.mjs";
import {
	applyQuestionBinding,
	requireAdmissibleQuestions,
} from "../questions/question-ledger.mjs";
import { buildHandReceipts, buildShuffledCards } from "./random-draws.mjs";

export const applyEmptyDeckEvent = (tablePosition, play) => {
	if (!tablePosition.zones[ZONE_DECK].length)
		play.applyEvent(EVENT_DECK_EMPTIED, {
			decksLeft: countDecksLeft(tablePosition),
		});
};

// A skipped face remains in place for the next seat or the first draw.
export const drawOpeningCard = (stock, allows) => {
	const index = allows ? stock.findIndex(allows) : 0;
	if (index < 0 || index >= stock.length)
		throw new Error("Opening hand lacks eligible cards");
	return stock.splice(index, 1)[0];
};

const dealOpeningHands = ({ stock, seats, starter, handSize }) => {
	const order = listSeatsFromStarter(seats, starter);
	const deck = [...stock];
	const receipts = buildHandReceipts(order, handSize, () =>
		drawOpeningCard(deck),
	).map(({ id, seat }) => ({ placeId: id, seat }));
	const hands = Object.fromEntries(seats.map((seat) => [seat, []]));
	for (const { placeId, seat } of receipts) hands[seat].push(placeId);
	return { hands, receipts, stock: deck };
};

export const dealRankedDeck = (tablePosition, play, { questions }) => {
	const { shared, game } = tablePosition.rules;
	const deck = shared.deck;
	const ranks = Object.entries(deck.rankKinds)
		.filter(([kind]) => kind !== JOKER_KIND_ID)
		.flatMap(([, bandRanks]) => bandRanks);
	const faces = deck.playSuits.flatMap((suit) =>
		ranks.map((rank) => ({ rank, suit })),
	);
	faces.push(...buildJokerFaces(deck, game.jokerCount ?? 0));
	const places = faces.map((face, index) =>
		buildIndexedCardPlace(face, index, deck),
	);
	tablePosition.cardPlaces = Object.fromEntries(
		places.map((place) => [place.id, place]),
	);
	tablePosition.ledger = requireAdmissibleQuestions(
		questions.map(({ id, area, band, rests_on }) => ({
			id,
			area,
			band,
			rests_on,
		})),
	);
	const seats = tablePosition.seats.map(({ id }) => id);
	const opening = dealOpeningHands({
		stock: buildShuffledCards(
			places.map((place) => place.id),
			play.random,
		),
		seats,
		starter: tablePosition.starter,
		handSize: shared.handSize,
	});
	tablePosition.zones = { [ZONE_DECK]: opening.stock, [ZONE_PILE]: [] };
	for (const seat of seats)
		tablePosition.zones[formatHandZone(seat)] = opening.hands[seat];
	for (const { placeId: id, seat } of opening.receipts) {
		applyQuestionBinding(tablePosition, id, play.random);
		play.applyEvent(EVENT_CARD_DEALT, { id, seat });
	}
	for (const seat of seats)
		play.applyEvent(EVENT_DEALT, { seat, ids: [...opening.hands[seat]] });
};

export const isDeckSupplyDue = (tablePosition, rule) => {
	return (
		!tablePosition.zones[ZONE_DECK].length &&
		(Boolean(tablePosition.collect) ||
			tablePosition.phase === PHASE_OWING ||
			(tablePosition.phase === PHASE_CHOOSE &&
				!tablePosition.zones[formatHandZone(tablePosition.turnSeat)].some(
					(id) => rule.fits(tablePosition, id),
				)))
	);
};

export const applyDeckSupply = (tablePosition, game, play) => {
	const kept = new Set(game.keepsOnRebuild(tablePosition));
	const gathered = tablePosition.zones[ZONE_PILE].filter((id) => !kept.has(id));
	if (!(countDecksLeft(tablePosition) && gathered.length))
		return play.applyGameEnd(
			tablePosition.finishingRound ? game.endReasons[0] : END_DECKS_SPENT,
		);
	tablePosition.zones[ZONE_DECK] = buildShuffledCards(gathered, play.random);
	tablePosition.zones[ZONE_PILE] = tablePosition.zones[ZONE_PILE].filter((id) =>
		kept.has(id),
	);
	tablePosition.rebuilds++;
	play.applyEvent(EVENT_REBUILT, {
		ids: [...tablePosition.zones[ZONE_DECK]],
		decksLeft: countDecksLeft(tablePosition),
	});
};
