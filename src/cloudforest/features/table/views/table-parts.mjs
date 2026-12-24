import { DATA_LABEL } from "../../../consts/table-markup.mjs";
import {
	HAND,
	PAGE_HEADING,
	SEAT,
	TABLE_CENTRE,
	TABLE_TOOLS,
} from "../consts/table-markup.mjs";

export function mountTableBoard(table, board, cover) {
	table.innerHTML = board + cover;
}

export function mountQuestionWindow(page, table, markup) {
	table.insertAdjacentHTML("beforeend", markup);
	return page.getElementById("question-window");
}

export function putQuestionBeforeTableTools(table, $, question) {
	$(TABLE_TOOLS, table).before(question);
}

export function mountBoardPanel(page, table, $, game) {
	const centre = $(TABLE_CENTRE, table);
	const panel = page.createElement("section");
	panel.className = "g g-" + game;
	panel.dataset.g = game;
	centre.append(panel);
}

export function mountTableSeats(table, $$) {
	table.setAttribute("aria-labelledby", PAGE_HEADING);
	return $$(SEAT, table);
}

export function bindTableHands(seats, $, bindHand) {
	for (const seat of seats) bindHand($(HAND, seat));
}

export function applyTableLabels(table, $$, readWord) {
	$$(DATA_LABEL, table).forEach(readWord);
}

export const readTableControls = (page, table, $) => [
	$(".heap .lantern", table),
	page.getElementById("pause"),
	page.getElementById("lamp"),
];

export const readTableAnnouncer = (page) => page.getElementById("say");

export function mountTableArt(main, markup) {
	main.insertAdjacentHTML("beforebegin", markup);
}
