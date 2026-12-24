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

export const readSuitWindow = (table, findElement) =>
	findElement(SUIT_WINDOW, table);

export const readSuitButton = (table, findElement) =>
	findElement(SUITS_BUTTON, table);

export const readPileOrigin = (pile) =>
	pile?.getClientRects().length ? pile.getBoundingClientRect() : null;

export const readTopPileCard = (table, findElement) =>
	findElement(TOP_CARD, table);

export const readDeckStack = (table, findElement) =>
	findElement(FRONT_STACK, table);

export const readPileStack = (table, findElement) =>
	findElement(PILE_STACK, table);

export const readPileFace = ({
	table,
	findElement,
	id,
	escapeSelector = globalThis.CSS?.escape,
}) => findElement(`${PILE_STACK} [data-card="${escapeSelector(id)}"]`, table);

export const readDeckLaunchBounds = (deck, table, findElement) =>
	readFlightBounds(
		deck.getClientRects().length ? deck : findElement(TABLE_CENTRE, table),
	);

export const readHandFlightWidth = (
	table,
	measureStyle = globalThis.getComputedStyle,
) => parseFloat(measureStyle(table).getPropertyValue("--table-hand-width"));

export function readDealFaces({
	table,
	findElement,
	selectElements,
	readCardOf,
}) {
	const hands = selectElements(HAND_CARD_ITEM, table).flatMap((row) => {
		const seat = row.closest(SEAT);
		return seat.hidden
			? []
			: [
					[
						row.dataset.card,
						{
							face: readCardOf(row),
							slot: row.parentElement,
							fallback: findElement(HAND_TOGGLE, seat),
						},
					],
				];
	});
	const board = selectElements(FLASH_PLACES, table).map((row) => [
		row.dataset.card,
		{ face: row.firstElementChild, slot: row, fallback: row },
	]);
	return new Map([...hands, ...board]);
}
