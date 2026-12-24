import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import {
	paintPageScreen,
	paintTableSeatCount,
} from "../../../shared/page-screen.mjs";
import {
	CARD_FIGURE,
	HAND_TABLE_ATTRIBUTE,
	OPEN_RULES_CONTROLS,
	OPENING_DEAL,
	PAGE_HEADING,
} from "../consts/table-markup.mjs";

export const paintPlayingTable = ({
	main,
	table,
	game,
	hasHand,
	seatCount,
}) => {
	paintPageScreen(main, PAGE_SCREEN.play);
	table.dataset.game = game;
	table.toggleAttribute(HAND_TABLE_ATTRIBUTE, hasHand);
	paintTableSeatCount(main, table, seatCount);
};

export const paintTableRebuild = (table) =>
	table.setAttribute("data-rebuilding", "");

export const paintOpeningDeal = (table) => {
	table.setAttribute(OPENING_DEAL, "");
	table.setAttribute("data-before-deal", "");
};

export const paintCollectRulesAddress = (page, hash) => {
	for (const link of page.querySelectorAll(OPEN_RULES_CONTROLS))
		link.hash = hash;
};

export const paintHiddenEnding = (end) => {
	if (end) end.hidden = true;
};

export const paintPlayingHeading = ({ page, table, title, answerMode }) => {
	if (answerMode) table.dataset.answers = answerMode;
	else delete table.dataset.answers;
	page.getElementById(PAGE_HEADING).textContent = title;
};

export const paintDrawControl = (button, visible) => {
	button.hidden = !visible;
};

export const isDrawControlShown = (button) => !button.hidden;

export const paintQuestionInert = (question, inert) => {
	question.inert = inert;
};

export const paintFlashCount = (table, findElement, board) => {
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
};
