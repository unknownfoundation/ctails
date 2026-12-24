import { part, styleTable } from "../../../adapters/parts.mjs";
import { readWord } from "../../../adapters/script-words.mjs";
import { DATA_LABEL } from "../../../consts/table-markup.mjs";
import { END_AGAIN } from "../consts/ending-markup.mjs";
import {
	main,
	$$,
	setEndingScreen,
	pageDocument,
} from "../../../board-page.mjs";

export const readReplayControl = (page = pageDocument) =>
	page.getElementById(END_AGAIN);

export async function loadEnd(setEndingDrawings) {
	const [result] = await Promise.all([part("end"), styleTable()]);
	main.insertAdjacentHTML("beforeend", result.markup);
	setEndingDrawings(result.drawings);
	const screen = main.lastElementChild;
	setEndingScreen(screen);
	$$(DATA_LABEL, screen).forEach(readWord);
}
