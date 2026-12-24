// Table focus is read from the active control and its current replacement.
import { TABLE_SELECTOR } from "../../../consts/page-markup.mjs";
import {
	DRAW_CARD,
	HAND_CARD_ITEM,
	PAGE_HEADING,
	QUESTION_CONTROLS,
} from "../consts/table-markup.mjs";

export const isVisiblePlayTarget = (element) => {
	return (
		element &&
		!element.closest("[inert]") &&
		!element.matches(":disabled") &&
		element.checkVisibility({ visibilityProperty: true })
	);
};

export const isPageFocus = (page, element) => page.activeElement === element;

export const readFocusedHandCard = (focused) =>
	focused?.closest?.(HAND_CARD_ITEM)?.dataset.card;

export const readDrawControl = (page) => page.getElementById(DRAW_CARD);

export const readTableHeading = (page) => page.getElementById(PAGE_HEADING);

export const readActionPicks = (scope, selector) => [
	...scope.querySelectorAll(selector),
];

export const readFocusedCardId = (button) =>
	button.closest("[data-card]")?.dataset.card;

export const readPanelButtons = (table, selector) => {
	const panel = table.querySelector(selector);
	return readActionPicks(panel, "button");
};

export const hasPlayableFocus = (table, playable) => {
	const page = table.ownerDocument;
	return page.activeElement !== page.body && playable(page.activeElement);
};

export const readTableFocus = (page, opener) => {
	const focused = page.activeElement;
	const card = readFocusedHandCard(focused);
	if (card) return { card };
	if (focused?.dataset?.move) return { move: focused.dataset.move };
	return { control: focused?.closest?.(TABLE_SELECTOR) ? focused : opener };
};

export const readRemountedFocus = (table, selectElements, { card, move }) => {
	return selectElements(QUESTION_CONTROLS, table).find(
		(button) =>
			isVisiblePlayTarget(button) &&
			(card
				? readFocusedHandCard(button) === card
				: move && button.dataset.move === move),
	);
};

export const bindHandoverListeners = ({ table, card, release, options }) => {
	for (const input of ["keydown", "pointermove", "pointerdown"])
		table.ownerDocument.addEventListener(input, release, options);
	card.addEventListener("blur", release, options);
};

export const readPreviousBoardFocus = (panel, selectElements, move) =>
	selectElements("button", panel).find(
		(button) => !button.disabled && button.dataset.move === move,
	);

export const readPlayingFocus = (page) => page.activeElement;

export const scrollDrawingCard = ({ face, slot }) => {
	if (slot.scrollWidth > slot.clientWidth)
		face.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
};

export const readSteppingBoardFocus = (panel, selectElements, playable) =>
	selectElements("button", panel).find(playable);
