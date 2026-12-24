// Ending actions follow the two controls below the report.
import { END_AGAIN, END_OTHER, END_HEADING } from "../consts/ending-markup.mjs";
export function writeEndingActionListeners(pageDocument, onReplay, onNewGame) {
	pageDocument.getElementById(END_AGAIN).onclick = (event) => {
		event.preventDefault();
		onReplay();
	};
	pageDocument.getElementById(END_OTHER).onclick = (event) => {
		event.preventDefault();
		onNewGame();
	};
}

export const readEndingHeading = (page) => page.getElementById(END_HEADING);
