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
	const game =
		(screen === PAGE_SCREEN.setup
			? readSetupGame()
			: screen === PAGE_SCREEN.end
				? readEndingGame()
				: readTableGame()) || GAME.lastCard;
	const title =
		screen === PAGE_SCREEN.setup
			? formatWord("setup.stepGame")
			: screen === PAGE_SCREEN.end
				? formatGameName(game)
				: formatWord("site.title", { game: formatGameName(game) });

	writeTabTitle(
		formatWord("site.tabTitle", { title, site: formatWord("site.name") }),
	);
}
