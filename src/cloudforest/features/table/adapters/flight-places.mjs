import {
	FLASH_PLACES,
	FRONT_STACK,
	HAND_CARD_ITEM,
	HAND_TOGGLE,
	PILE_STACK,
	SEAT,
	SUIT_WINDOW,
	SUITS_BUTTON,
	TABLE_CENTRE,
	TOP_CARD,
} from "../consts/table-markup.mjs";

export const readFlightBounds = (place) =>
	place.getBoundingClientRect ? place.getBoundingClientRect() : place;

export const readSuitWindow = (table, $) => $(SUIT_WINDOW, table);

export const readSuitButton = (table, $) => $(SUITS_BUTTON, table);

export const readPileOrigin = (pile) =>
	pile?.getClientRects().length ? pile.getBoundingClientRect() : null;

export const readTopPileCard = (table, $) => $(TOP_CARD, table);

export const readDeckStack = (table, $) => $(FRONT_STACK, table);

export const readPileStack = (table, $) => $(PILE_STACK, table);

export const readPileFace = (
	table,
	$,
	id,
	escapeSelector = globalThis.CSS?.escape,
) => $('.pile-stack [data-card="' + escapeSelector(id) + '"]', table);

export const readDeckLaunchBounds = (deck, table, $) =>
	readFlightBounds(
		deck.getClientRects().length ? deck : $(TABLE_CENTRE, table),
	);

export const readHandFlightWidth = (
	table,
	measureStyle = globalThis.getComputedStyle,
) => parseFloat(measureStyle(table).getPropertyValue("--table-hand-width"));

export function readDealFaces(table, $, $$, cardOf) {
	const hands = $$(HAND_CARD_ITEM, table).flatMap((row) => {
		const seat = row.closest(SEAT);
		return seat.hidden
			? []
			: [
					[
						row.dataset.card,
						{
							face: cardOf(row),
							slot: row.parentElement,
							fallback: $(HAND_TOGGLE, seat),
						},
					],
				];
	});
	const board = $$(FLASH_PLACES, table).map((row) => [
		row.dataset.card,
		{ face: row.firstElementChild, slot: row, fallback: row },
	]);
	return new Map([...hands, ...board]);
}
