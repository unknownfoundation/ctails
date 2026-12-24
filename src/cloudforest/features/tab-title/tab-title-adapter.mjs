// The page updates the tab after its screen changes.
import { end, main, pageDocument, table } from "../../adapters/board-page.mjs";
import { readPageScreen } from "../../shared/page-screen.mjs";

export const bindTabTitleObserver = (update) => {
	new MutationObserver(update).observe(main, {
		attributes: true,
		attributeFilter: ["data-screen"],
	});
};

export const readTitleScreen = () => readPageScreen(main);

export const readEndingGame = () => end?.dataset.game;

export const readTableGame = () => table.dataset.game;

export const writeTabTitle = (title) => {
	pageDocument.title = title;
};
