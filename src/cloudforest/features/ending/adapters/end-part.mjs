import { loadPart, loadTableStyles } from "../../../adapters/parts.mjs";
import { writePageWord } from "../../../adapters/script-words.mjs";
import { DATA_LABEL } from "../../../consts/page-markup.mjs";
import { END_AGAIN } from "../consts/ending-markup.mjs";
import {
	main,
	selectElements,
	bindEndingScreen,
	pageDocument,
} from "../../../board-page.mjs";

export const readReplayControl = (page = pageDocument) =>
	page.getElementById(END_AGAIN);

export async function loadEnd(bindEndingDrawings) {
	const [result] = await Promise.all([loadPart("end"), loadTableStyles()]);
	main.insertAdjacentHTML("beforeend", result.markup);
	bindEndingDrawings(result.drawings);
	const screen = main.lastElementChild;
	bindEndingScreen(screen);
	selectElements(DATA_LABEL, screen).forEach(writePageWord);
}
