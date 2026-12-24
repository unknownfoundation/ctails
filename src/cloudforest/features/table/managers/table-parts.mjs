// Mount and bind the parts once the page has received them.
import { part, styleTable } from "../../../adapters/parts.mjs";
import {
	setSpokenWordField,
	readWord,
	mergeTableWords,
} from "../../../adapters/script-words.mjs";
import {
	pageDocument,
	table,
	$,
	$$,
	setPauseControls,
	main,
} from "../../../board-page.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { gameData, setTableSeats, seats } from "../../../game-tables.mjs";
import { bindCreatures } from "./creature-motion.mjs";
import {
	applyTableLabels,
	bindTableHands,
	mountBoardPanel,
	mountQuestionWindow,
	mountTableArt,
	mountTableBoard,
	mountTableSeats,
	putQuestionBeforeTableTools,
	readTableAnnouncer,
	readTableControls,
} from "../views/table-parts.mjs";

let readQuestionWindow;
let setQuestionWindow;
let bindHandRail;
let bindPauseCover;

export function connectParts({
	readQuestionWindow: readQuestionWindowInput,
	setQuestionWindow: setQuestionWindowInput,
	bindHandRail: bindHandRailInput,
	bindPauseCover: bindPauseCoverInput,
}) {
	readQuestionWindow = readQuestionWindowInput;
	setQuestionWindow = setQuestionWindowInput;
	bindHandRail = bindHandRailInput;
	bindPauseCover = bindPauseCoverInput;
	tableArtReady = false;
}

export async function loadTable(g) {
	const [base, question] = await Promise.all([
		tableResources(),
		part("game-last-card"),
		styleTable(),
	]);
	mountTableBoard(table, base.board, base.cover);
	if (!readQuestionWindow()) {
		setQuestionWindow(
			mountQuestionWindow(pageDocument, table, question.markup),
			question.pieces.timer,
		);
	}
	// the window's controls come in the focus order before the table's three buttons
	putQuestionBeforeTableTools(table, $, readQuestionWindow());
	if (g === GAME.collect || !gameData.offers[g].handSize)
		mountBoardPanel(pageDocument, table, $, g);
	setTableSeats(mountTableSeats(table, $$));
	bindTableHands(seats, $, bindHandRail);
	setPauseControls(...readTableControls(pageDocument, table, $));
	bindPauseCover();
	setSpokenWordField(readTableAnnouncer(pageDocument));
	applyTableLabels(table, $$, readWord);
	bindCreatures();
}
let tableArtReady;

async function tableResources() {
	const [base] = await Promise.all([part("table"), styleTable()]);
	if (!tableArtReady) {
		mountTableArt(main, base.art);
		mergeTableWords(base.words);
		tableArtReady = true;
	}
	return base;
}
