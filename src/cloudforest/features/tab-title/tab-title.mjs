// The visible screen determines which title the tab shows.

import { gameData } from "../../adapters/game-tables.mjs";
import { PAGE_SCREEN } from "../../consts/game-vocabulary.mjs";
import { formatGameName, formatWord } from "../../shared/script-word-book.mjs";
import {
	bindTabTitleObserver,
	readEndingGame,
	readTableGame,
	readTitleScreen,
	writeTabTitle,
} from "./tab-title-adapter.mjs";

const showTabTitle = (readSetupGame) => {
	const screen = readTitleScreen();
	const readSelectedGame = () => {
		if (screen === PAGE_SCREEN.setup) {
			return readSetupGame();
		}
		if (screen === PAGE_SCREEN.end) {
			return readEndingGame();
		}
		return readTableGame();
	};
	const game = readSelectedGame() || gameData.firstGame;
	let title;
	if (screen === PAGE_SCREEN.setup) {
		title = formatWord("setup.stepGame");
	} else {
		if (screen === PAGE_SCREEN.end) {
			title = formatGameName(game);
		} else {
			title = formatWord("site.title", { game: formatGameName(game) });
		}
	}

	writeTabTitle(
		formatWord("site.tabTitle", { title, site: formatWord("site.name") }),
	);
};

export const startTabTitle = (readSetupGame) => {
	const showCurrentTabTitle = () => showTabTitle(readSetupGame);
	bindTabTitleObserver(showCurrentTabTitle);
	showCurrentTabTitle();
};
