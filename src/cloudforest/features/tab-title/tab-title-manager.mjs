// The visible screen determines which title the tab shows.
import { GAME, PAGE_SCREEN } from "../../consts/game-vocabulary.mjs";
import { word, gameName } from "../../adapters/script-words.mjs";
import {
	readEndingGame,
	readTableGame,
	readTitleScreen,
	writeTabTitle,
	writeTabTitleObserver,
} from "./tab-title-adapter.mjs";

export function initializeTabTitle(readSetupGame) {
	const update = () => showTabTitle(readSetupGame);
	writeTabTitleObserver(update);
	update();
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
			? word("setup.stepGame")
			: screen === PAGE_SCREEN.end
				? gameName(game)
				: word("site.title", { game: gameName(game) });

	writeTabTitle(word("site.tabTitle", { title, site: word("site.name") }));
}
