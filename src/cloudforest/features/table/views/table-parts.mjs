import { DATA_LABEL } from "../../../consts/page-markup.mjs";
import {
	GAME_PANEL_PREFIX,
	PAGE_HEADING,
	QUESTION_WINDOW_ID,
	SEAT,
	TABLE_CENTRE,
	TABLE_TOOLS,
} from "../consts/table-markup.mjs";

export const paintTableBoard = (table, board, cover) => {
	table.innerHTML = board + cover;
};

export const paintQuestionWindow = (page, table, markup) => {
	table.insertAdjacentHTML("beforeend", markup);
	return page.getElementById(QUESTION_WINDOW_ID);
};

export const paintQuestionBeforeTableTools = (table, findElement, question) => {
	findElement(TABLE_TOOLS, table).before(question);
};

export const paintBoardPanelMount = ({ page, table, findElement, game }) => {
	const centre = findElement(TABLE_CENTRE, table);
	const panel = page.createElement("section");
	panel.className = `game-panel ${GAME_PANEL_PREFIX}${game}`;
	panel.dataset.gamePanel = game;
	centre.append(panel);
};

export const paintMountedTableSeats = (table, selectElements) => {
	table.setAttribute("aria-labelledby", PAGE_HEADING);
	return selectElements(SEAT, table);
};

export const paintTableLabels = (table, selectElements, writePageWord) => {
	selectElements(DATA_LABEL, table).forEach(writePageWord);
};

export const paintTableArt = (main, markup) => {
	main.insertAdjacentHTML("beforebegin", markup);
};
