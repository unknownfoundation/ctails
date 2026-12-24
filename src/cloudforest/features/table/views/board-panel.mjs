import { FLASH_PLACES, CARD_SEAL, PICK } from "../consts/table-markup.mjs";

export const readBoardPanel = (table, $, game) => $(".g-" + game, table);

export const readPreviousBoardState = (table, page) => ({
	state: table.dataset.gstate,
	move: page.activeElement?.dataset?.move,
});

export function paintBoardMarkup(panel, $, $$, html, tilt) {
	panel.innerHTML = html;
	// Flash uses the small tilt of an open hand. Last card alone uses seals.
	$$(FLASH_PLACES, panel).forEach((place) => {
		place.style.setProperty("--laid-share", tilt(place.dataset.card));
		$(CARD_SEAL, place)?.remove();
	});
}

export function paintBoardState(table, state) {
	Object.assign(table.dataset, state);
}

export function findSteppingBoardFocus(table, panel, $$, playable) {
	table.classList.remove("is-board-stepping");
	void table.offsetWidth;
	table.classList.add("is-board-stepping");
	return $$("button", panel).find(playable);
}

export const findPreviousBoardFocus = (panel, $$, move) =>
	$$("button", panel).find(
		(button) => !button.disabled && button.dataset.move === move,
	);

export const isBoardCardButton = (target) => target.matches(PICK);
