// Mount and bind the parts once the page has received them.

import {
	bindPauseControls,
	findElement,
	main,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import {
	bindTableSeats,
	gameData,
	tableSeats,
} from "../../../adapters/game-tables.mjs";
import { loadPart, loadTableStyles } from "../../../adapters/parts.mjs";
import {
	bindSpokenWordField,
	writePageWord,
} from "../../../adapters/script-words.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import {
	QUESTION_PART,
	TABLE_PART,
} from "../../../consts/resource-addresses.mjs";
import { applyTableWords } from "../../../shared/script-word-book.mjs";
import { bindTableHands } from "../adapters/hand-rail.mjs";
import {
	readTableAnnouncer,
	readTableControls,
} from "../adapters/table-elements.mjs";
import {
	paintBoardPanelMount,
	paintMountedTableSeats,
	paintQuestionBeforeTableTools,
	paintQuestionWindow,
	paintTableArt,
	paintTableBoard,
	paintTableLabels,
} from "../views/table-parts.mjs";
import { bindCritters } from "./critter-motion.mjs";

let readQuestionWindow;

let bindQuestionWindowElements;

let bindHandRail;

let bindPauseCover;

let tableArtReady;

const applyTableBaseResources = async () => {
	const [base] = await Promise.all([loadPart(TABLE_PART), loadTableStyles()]);
	if (!tableArtReady) {
		paintTableArt(main, base.art);
		applyTableWords(base.words);
		tableArtReady = true;
	}
	return base;
};

export const bindParts = ({
	readQuestionWindow: readQuestionWindowInput,
	bindQuestionWindowElements: bindQuestionWindowElementsInput,
	bindHandRail: bindHandRailInput,
	bindPauseCover: bindPauseCoverInput,
}) => {
	readQuestionWindow = readQuestionWindowInput;
	bindQuestionWindowElements = bindQuestionWindowElementsInput;
	bindHandRail = bindHandRailInput;
	bindPauseCover = bindPauseCoverInput;
	tableArtReady = false;
};

export const applyTableResources = async (gameId) => {
	const [base, question] = await Promise.all([
		applyTableBaseResources(),
		loadPart(QUESTION_PART),
	]);
	paintTableBoard(table, base.board, base.cover);
	if (!readQuestionWindow()) {
		bindQuestionWindowElements(
			paintQuestionWindow(pageDocument, table, question.markup),
			question.pieces.timer,
		);
	}
	// the window's controls come in the focus order before the table's three buttons
	paintQuestionBeforeTableTools(table, findElement, readQuestionWindow());
	if (gameId === GAME.collect || !gameData.offers[gameId].handSize)
		paintBoardPanelMount({
			page: pageDocument,
			table,
			findElement,
			game: gameId,
		});
	bindTableSeats(paintMountedTableSeats(table, selectElements));
	bindTableHands(tableSeats, findElement, bindHandRail);
	bindPauseControls(...readTableControls(pageDocument, table, findElement));
	bindPauseCover();
	bindSpokenWordField(readTableAnnouncer(pageDocument));
	paintTableLabels(table, selectElements, writePageWord);
	bindCritters();
};
