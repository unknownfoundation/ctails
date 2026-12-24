// Mount and bind the parts once the page has received them.
import { loadPart, loadTableStyles } from "../../../adapters/parts.mjs";
import {
	bindSpokenWordField,
	writePageWord,
	writeTableWords,
} from "../../../adapters/script-words.mjs";
import {
	pageDocument,
	table,
	findElement,
	selectElements,
	bindPauseControls,
	main,
} from "../../../board-page.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { gameData, bindTableSeats, tableSeats } from "../../../game-tables.mjs";
import { bindCreatures } from "./creature-motion.mjs";
import {
	paintTableLabels,
	bindTableHands,
	paintBoardPanelMount,
	paintQuestionWindow,
	paintTableArt,
	paintTableBoard,
	paintMountedTableSeats,
	paintQuestionBeforeTableTools,
	readTableAnnouncer,
	readTableControls,
} from "../views/table-parts.mjs";

let readQuestionWindow;
let bindQuestionWindowElements;
let bindHandRail;
let bindPauseCover;
let tableArtReady;

export function bindParts({
	readQuestionWindow: readQuestionWindowInput,
	bindQuestionWindowElements: setQuestionWindowInput,
	bindHandRail: bindHandRailInput,
	bindPauseCover: bindPauseCoverInput,
}) {
	readQuestionWindow = readQuestionWindowInput;
	bindQuestionWindowElements = setQuestionWindowInput;
	bindHandRail = bindHandRailInput;
	bindPauseCover = bindPauseCoverInput;
	tableArtReady = false;
}

export async function loadTable(gameId) {
	const [base, question] = await Promise.all([
		loadTableResources(),
		loadPart("game-last-card"),
		loadTableStyles(),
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
	bindCreatures();
}

async function loadTableResources() {
	const [base] = await Promise.all([loadPart("table"), loadTableStyles()]);
	if (!tableArtReady) {
		paintTableArt(main, base.art);
		writeTableWords(base.words);
		tableArtReady = true;
	}
	return base;
}
