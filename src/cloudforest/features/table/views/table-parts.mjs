import { DATA_LABEL } from "../../../consts/table-markup.mjs";
import {
	HAND,
	PAGE_HEADING,
	SEAT,
	TABLE_CENTRE,
	TABLE_TOOLS,
} from "../consts/table-markup.mjs";

export function paintTableBoard(table, board, cover) {
	table.innerHTML = board + cover;
}

export function paintQuestionWindow(page, table, markup) {
	table.insertAdjacentHTML("beforeend", markup);
	return page.getElementById("question-window");
}

export function paintQuestionBeforeTableTools(table, findElement, question) {
	findElement(TABLE_TOOLS, table).before(question);
}

export function paintBoardPanelMount(page, table, findElement, game) {
	const centre = findElement(TABLE_CENTRE, table);
	const panel = page.createElement("section");
	panel.className = "g g-" + game;
	panel.dataset.g = game;
	centre.append(panel);
}

export function paintMountedTableSeats(table, selectElements) {
	table.setAttribute("aria-labelledby", PAGE_HEADING);
	return selectElements(SEAT, table);
}

export function bindTableHands(seats, findElement, bindHand) {
	for (const seat of seats) bindHand(findElement(HAND, seat));
}

export function paintTableLabels(table, selectElements, readWord) {
	selectElements(DATA_LABEL, table).forEach(readWord);
}

export const readTableControls = (page, table, findElement) => [
	findElement(".heap .lantern", table),
	page.getElementById("pause"),
	page.getElementById("lamp"),
];

export const readTableAnnouncer = (page) => page.getElementById("say");

export function paintTableArt(main, markup) {
	main.insertAdjacentHTML("beforebegin", markup);
}
