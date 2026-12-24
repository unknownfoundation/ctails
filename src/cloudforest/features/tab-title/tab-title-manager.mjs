// The visible screen determines which title the tab shows.
import { GAME, PAGE_SCREEN } from "../../consts/game-vocabulary.mjs";
import { formatWord, formatGameName } from "../../adapters/script-words.mjs";
import {
	readEndingGame,
	readTableGame,
	readTitleScreen,
	writeTabTitle,
	bindTabTitleObserver,
} from "./tab-title-adapter.mjs";

export function startTabTitle(readSetupGame) {
	const showCurrentTabTitle = () => showTabTitle(readSetupGame);
	bindTabTitleObserver(showCurrentTabTitle);
	showCurrentTabTitle();
}

function showTabTitle(readSetupGame) {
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
	const game = readSelectedGame() || GAME.lastCard;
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
}
