// Physical faces survive a shuffle. A question belongs to one stay in a hand.
import { orderSeatsFromStarter, handZone } from "../hands.mjs";
import { JOKER_KIND_ID } from "../../../../engine/deck/deck-vocabulary.mjs";
import { createCardPlace } from "./card-places.mjs";
import { shuffleCards, handReceipts } from "./random-draws.mjs";
import { admitQuestions, bindQuestion } from "../questions/question-ledger.mjs";

export function countDecksLeft(table) {
	return (
		table.rules.game.deckRebuildLimit -
		table.rebuilds -
		Number(table.zones.deck.length === 0)
	);
}

// A skipped face remains in place for the next seat or the first draw.
export function takeOpeningCard(stock, allows) {
	const index = allows ? stock.findIndex(allows) : 0;
	if (index < 0 || index >= stock.length)
		throw new Error("Opening hand lacks eligible cards");
	return stock.splice(index, 1)[0];
}

export function dealOpeningHands({ stock, seats, starter, handSize, allows }) {
	if (!seats.includes(starter) || stock.length < handSize * seats.length)
		throw new Error("Opening hands lack a starter or stock");
	const order = orderSeatsFromStarter(seats, starter);
	const deck = [...stock];
	const receipts = handReceipts(order, handSize, () =>
		takeOpeningCard(deck, allows),
	).map(({ id, seat }) => ({ placeId: id, seat }));
	const hands = Object.fromEntries(seats.map((seat) => [seat, []]));
	for (const { placeId, seat } of receipts) hands[seat].push(placeId);
	return { hands, receipts, stock: deck };
}

export function dealRankedDeck(table, play, { questions }) {
	const { shared, game } = table.rules;
	const deck = shared.deck;
	const ranks = Object.entries(deck.rankKinds)
		.filter(([kind]) => kind !== JOKER_KIND_ID)
		.flatMap(([, ranks]) => ranks);
	const faces = deck.playSuits.flatMap((suit) =>
		ranks.map((rank) => ({ rank, suit })),
	);
	for (const artId of deck.jokerPictureIds.slice(0, game.jokerCount ?? 0))
		faces.push({ rank: deck.rankKinds.joker[0], artId });
	const places = faces.map((face, index) =>
		createCardPlace({ id: "place-" + index, ...face }, deck),
	);
	table.cardPlaces = Object.fromEntries(
		places.map((place) => [place.id, place]),
	);
	table.ledger = admitQuestions(
		questions.map(({ id, area, band, rests_on }) => ({
			id,
			area,
			band,
			rests_on,
		})),
	);
	const seats = table.seats.map(({ id }) => id);
	const opening = dealOpeningHands({
		stock: shuffleCards(
			places.map((place) => place.id),
			play.random,
		),
		seats,
		starter: table.starter,
		handSize: shared.handSize,
		...(game.restrictOpeningHand && {
			allows: (id) => table.cardPlaces[id].kind !== JOKER_KIND_ID,
		}),
	});
	table.zones = { deck: opening.stock, pile: [] };
	for (const seat of seats) table.zones[handZone(seat)] = opening.hands[seat];
	for (const { placeId: id, seat } of opening.receipts) {
		bindQuestion(table, id, play.random);
		play.emit("cardDealt", { id, seat });
	}
	for (const seat of seats)
		play.emit("dealt", { seat, ids: [...opening.hands[seat]] });
}

export function isDeckSupplyDue(table, rule) {
	return (
		!table.zones.deck.length &&
		(Boolean(table.collect) ||
			table.phase === "owing" ||
			(table.phase === "choose" &&
				!table.zones[handZone(table.turnSeat)].some((id) =>
					rule.fits(table, id),
				)))
	);
}

export function ensureDeck(table, game, play) {
	if (table.zones.deck.length) return;
	const kept = new Set(game.keepsOnRebuild(table));
	const gathered = table.zones.pile.filter((id) => !kept.has(id));
	if (!countDecksLeft(table) || !gathered.length)
		return play.end(table.finishingRound ? game.endReasons[0] : "decks-spent");
	table.zones.deck = shuffleCards(gathered, play.random);
	table.zones.pile = table.zones.pile.filter((id) => kept.has(id));
	table.rebuilds++;
	play.emit("rebuilt", {
		ids: [...table.zones.deck],
		decksLeft: countDecksLeft(table),
	});
}
