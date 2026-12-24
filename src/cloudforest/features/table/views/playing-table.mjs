import { paintPageScreen } from "../../../shared/page-screen.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import {
	CARD_FIGURE,
	OPENING_DEAL,
	PAGE_HEADING,
} from "../consts/table-markup.mjs";

export const isPlayingQuestionHidden = (question) => question.hidden;

export const readPlayingFocus = (page) => page.activeElement;

export function paintPlayingSeatCount(main, table, count) {
	main.dataset.seats = table.dataset.seats = String(count);
}

export const hasPlayingCover = (table) => Boolean(table.dataset.cover);

export function paintPlayingTable(main, table, game, hasHand, seatCount) {
	paintPageScreen(main, PAGE_SCREEN.play);
	table.dataset.engine = game;
	table.dataset.game = game;
	table.toggleAttribute("data-hand-table", hasHand);
	paintPlayingSeatCount(main, table, seatCount);
}

export const paintTableRebuild = (table) =>
	table.setAttribute("data-rebuilding", "");

export function paintOpeningDeal(table) {
	table.setAttribute(OPENING_DEAL, "");
	table.setAttribute("data-before-deal", "");
}

export function paintCollectRulesAddress(page, hash) {
	for (const link of page.querySelectorAll(
		"#rules-open, [data-paused-tool=rules]",
	))
		link.hash = hash;
}

export function paintHiddenEnding(end) {
	if (end) end.hidden = true;
}

export function paintPlayingHeading(page, table, title, answers) {
	if (answers) table.dataset.answers = answers;
	else delete table.dataset.answers;
	page.getElementById(PAGE_HEADING).textContent = title;
}

export function paintDrawControl(button, visible) {
	button.hidden = !visible;
}

export const isDrawControlShown = (button) => !button.hidden;

export function paintQuestionInert(question, inert) {
	question.inert = inert;
}

export function paintFlashCount(table, findElement, board) {
	const figure = findElement(CARD_FIGURE, table);
	figure.hidden = !board;
	if (!board) {
		figure.textContent = "";
		delete figure.dataset.board;
		delete figure.dataset.boardCount;
	} else {
		figure.dataset.board = board.index;
		figure.dataset.boardCount = board.count;
		figure.textContent = board.label;
		figure.toggleAttribute("data-last-deck", board.last);
	}
}
