import { DATA_LABEL } from "../../../consts/page-markup.mjs";
import {
	HAND,
	PAGE_HEADING,
	SEAT,
	TABLE_CENTRE,
	TABLE_TOOLS,
	QUESTION_WINDOW_ID,
	PAUSE_CONTROL_ID,
	LAMP_CONTROL_ID,
	ANNOUNCER_ID,
	GAME_PANEL_PREFIX,
} from "../consts/table-markup.mjs";

export function paintTableBoard(table, board, cover) {
	table.innerHTML = board + cover;
}

export function paintQuestionWindow(page, table, markup) {
	table.insertAdjacentHTML("beforeend", markup);
	return page.getElementById(QUESTION_WINDOW_ID);
}

export function paintQuestionBeforeTableTools(table, findElement, question) {
	findElement(TABLE_TOOLS, table).before(question);
}

export function paintBoardPanelMount({ page, table, findElement, game }) {
	const centre = findElement(TABLE_CENTRE, table);
	const panel = page.createElement("section");
	panel.className = `game-panel ${GAME_PANEL_PREFIX}${game}`;
	panel.dataset.gamePanel = game;
	centre.append(panel);
}

export function paintMountedTableSeats(table, selectElements) {
	table.setAttribute("aria-labelledby", PAGE_HEADING);
	return selectElements(SEAT, table);
}

export function bindTableHands(seats, findElement, bindHand) {
	for (const seat of seats) bindHand(findElement(HAND, seat));
}

export function paintTableLabels(table, selectElements, writePageWord) {
	selectElements(DATA_LABEL, table).forEach(writePageWord);
}

export const readTableControls = (page, table, findElement) => [
	findElement(".heap .lantern", table),
	page.getElementById(PAUSE_CONTROL_ID),
	page.getElementById(LAMP_CONTROL_ID),
];

export const readTableAnnouncer = (page) => page.getElementById(ANNOUNCER_ID);

export function paintTableArt(main, markup) {
	main.insertAdjacentHTML("beforebegin", markup);
}
