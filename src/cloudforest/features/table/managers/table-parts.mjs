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
	setEndingScreen,
	end,
} from "../../../board-page.mjs";
import {
	TABLE_TOOLS,
	TABLE_CENTRE,
	PAGE_HEADING,
	SEAT,
	HAND,
	DATA_LABEL,
} from "../../../consts/table-markup.mjs";
import { GAME } from "../../../engine/offer.mjs";
import { gameData, setTableSeats, seats } from "../../../game-tables.mjs";
import { bindCreatures } from "./creature-motion.mjs";

let readQuestionWindow;
let setQuestionWindow;
let bindHandRail;
let bindPauseCover;
let setEndingDrawings;

export function connectParts({
	readQuestionWindow: readQuestionWindowInput,
	setQuestionWindow: setQuestionWindowInput,
	bindHandRail: bindHandRailInput,
	bindPauseCover: bindPauseCoverInput,
	setEndingDrawings: setEndingDrawingsInput,
}) {
	readQuestionWindow = readQuestionWindowInput;
	setQuestionWindow = setQuestionWindowInput;
	bindHandRail = bindHandRailInput;
	bindPauseCover = bindPauseCoverInput;
	setEndingDrawings = setEndingDrawingsInput;
	tableArtReady = false;
}

export async function loadTable(g) {
	const [base, question] = await Promise.all([
		tableResources(),
		part("game-last-card"),
		styleTable(),
	]);
	table.innerHTML = base.board + base.cover;
	if (!readQuestionWindow()) {
		table.insertAdjacentHTML("beforeend", question.markup);
		setQuestionWindow(
			pageDocument.getElementById("question-window"),
			question.pieces.timer,
		);
	}
	// the window's controls come in the focus order before the table's three buttons
	$(TABLE_TOOLS, table).before(readQuestionWindow());
	const centre = $(TABLE_CENTRE, table);
	if (g === GAME.collect || !gameData.offers[g].handSize) {
		const panel = pageDocument.createElement("section");
		panel.className = "g g-" + g;
		panel.dataset.g = g;
		centre.append(panel);
	}
	table.setAttribute("aria-labelledby", PAGE_HEADING);
	setTableSeats($$(SEAT, table));
	seats.forEach((seat) => {
		bindHandRail($(HAND, seat));
	});
	setPauseControls(
		$(".heap .lantern", table),
		pageDocument.getElementById("pause"),
		pageDocument.getElementById("lamp"),
	);
	bindPauseCover();
	setSpokenWordField(pageDocument.getElementById("say"));
	$$(DATA_LABEL, table).forEach(readWord);
	bindCreatures();
}
let tableArtReady;
export async function loadEnd() {
	const [result] = await Promise.all([part("end"), styleTable()]);
	main.insertAdjacentHTML("beforeend", result.markup);
	setEndingDrawings(result.drawings);
	setEndingScreen(main.lastElementChild);
	$$(DATA_LABEL, end).forEach(readWord);
}

async function tableResources() {
	const [base] = await Promise.all([part("table"), styleTable()]);
	if (!tableArtReady) {
		main.insertAdjacentHTML("beforebegin", base.art);
		mergeTableWords(base.words);
		tableArtReady = true;
	}
	return base;
}
