// Ending actions follow the two controls below the report.
import { pageDocument } from "../../../adapters/board-page.mjs";
import { END_AGAIN, END_HEADING, END_OTHER } from "../consts/ending-markup.mjs";

export const readEndingHeading = (page) => page.getElementById(END_HEADING);

export const readReplayControl = (page = pageDocument) =>
	page.getElementById(END_AGAIN);

export const bindEndingActionListeners = (page, onReplay, onNewGame) => {
	readReplayControl(page).onclick = (event) => {
		event.preventDefault();
		onReplay();
	};
	page.getElementById(END_OTHER).onclick = (event) => {
		event.preventDefault();
		onNewGame();
	};
};
