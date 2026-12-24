import {
	FLASH_PLACES,
	CARD_SEAL,
	PICK,
	GAME_PANEL_SELECTOR_PREFIX,
} from "../consts/table-markup.mjs";

export const readBoardPanel = (table, findElement, game) =>
	findElement(GAME_PANEL_SELECTOR_PREFIX + game, table);

export const readPreviousBoardState = (table, page) => ({
	state: table.dataset.gameState,
	move: page.activeElement?.dataset?.move,
});

export function paintBoardMarkup({
	panel,
	findElement,
	selectElements,
	html,
	tilt,
}) {
	panel.innerHTML = html;
	// Flash uses the small tilt of an open hand. Last card alone uses seals.
	for (const place of selectElements(FLASH_PLACES, panel)) {
		place.style.setProperty("--laid-share", tilt(place.dataset.card));
		findElement(CARD_SEAL, place)?.remove();
	}
}

export function paintBoardState(table, state) {
	Object.assign(table.dataset, state);
}

export function findSteppingBoardFocus({
	table,
	panel,
	selectElements,
	playable,
}) {
	table.classList.remove("is-board-stepping");
	const _layoutWidth = table.offsetWidth;
	table.classList.add("is-board-stepping");
	return selectElements("button", panel).find(playable);
}

export const findPreviousBoardFocus = (panel, selectElements, move) =>
	selectElements("button", panel).find(
		(button) => !button.disabled && button.dataset.move === move,
	);

export const isBoardCardButton = (target) => target.matches(PICK);
