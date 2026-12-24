// Table focus is read from the active control and its current replacement.
import { TABLE_SELECTOR } from "../../../consts/page-markup.mjs";
import {
	DRAW_CARD,
	HAND_CARD_ITEM,
	PAGE_HEADING,
	QUESTION_CONTROLS,
} from "../consts/table-markup.mjs";
export function isVisiblePlayTarget(element) {
	return (
		element &&
		!element.closest("[inert]") &&
		!element.matches(":disabled") &&
		element.checkVisibility({ visibilityProperty: true })
	);
}

export const isPageFocus = (page, element) => page.activeElement === element;

export const readFocusedCard = (focused) =>
	focused?.closest(HAND_CARD_ITEM)?.dataset.card;

export const readDrawControl = (page) => page.getElementById(DRAW_CARD);

export const readTableHeading = (page) => page.getElementById(PAGE_HEADING);

export const readActionPicks = (scope, selector) => [
	...scope.querySelectorAll(selector),
];

export const readFocusCard = (button) =>
	button.closest("[data-card]")?.dataset.card;

export function readPanelButtons(table, selector) {
	const panel = table.querySelector(selector);
	return panel ? readActionPicks(panel, "button") : [];
}

export function hasPlayableFocus(table, playable) {
	const page = table.ownerDocument;
	return page.activeElement !== page.body && playable(page.activeElement);
}

export function readTableFocus(page, opener) {
	const focused = page.activeElement;
	const card = focused?.closest?.(HAND_CARD_ITEM)?.dataset.card;
	if (card) return { card };
	if (focused?.dataset?.move) return { move: focused.dataset.move };
	return { control: focused?.closest?.(TABLE_SELECTOR) ? focused : opener };
}

export function readRemountedFocus(table, selectElements, { card, move }) {
	return selectElements(QUESTION_CONTROLS, table).find(
		(button) =>
			isVisiblePlayTarget(button) &&
			(card
				? button.closest(HAND_CARD_ITEM)?.dataset.card === card
				: move && button.dataset.move === move),
	);
}

export function bindHandoverListeners({ table, card, release, options }) {
	for (const input of ["keydown", "pointermove", "pointerdown"])
		table.ownerDocument.addEventListener(input, release, options);
	card.addEventListener("blur", release, options);
}
