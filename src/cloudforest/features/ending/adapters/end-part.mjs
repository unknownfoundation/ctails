import {
	bindEndingScreen,
	main,
	selectElements,
} from "../../../adapters/board-page.mjs";
import { loadPart, loadTableStyles } from "../../../adapters/parts.mjs";
import { writePageWord } from "../../../adapters/script-words.mjs";
import { DATA_LABEL } from "../../../consts/page-markup.mjs";
import { END_PART } from "../../../consts/resource-addresses.mjs";

export const loadEnd = async () => {
	const [result] = await Promise.all([loadPart(END_PART), loadTableStyles()]);
	main.insertAdjacentHTML("beforeend", result.markup);
	const screen = main.lastElementChild;
	bindEndingScreen(screen);
	selectElements(DATA_LABEL, screen).forEach(writePageWord);
	return result.drawings;
};
