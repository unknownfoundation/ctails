import { FLASH_PLACES, PICK } from "../consts/table-markup.mjs";

export const paintBoardMarkup = ({ panel, selectElements, html, tilt }) => {
	panel.innerHTML = html;
	// Flash uses the small tilt of an open hand.
	for (const place of selectElements(FLASH_PLACES, panel)) {
		place.style.setProperty("--laid-share", tilt(place.dataset.card));
	}
};

export const paintBoardState = (table, state) => {
	Object.assign(table.dataset, state);
};

export const paintBoardStepping = (table) => {
	table.classList.remove("is-board-stepping");
	const _layoutWidth = table.offsetWidth;
	table.classList.add("is-board-stepping");
};

export const isBoardCardButton = (target) => target.matches(PICK);
