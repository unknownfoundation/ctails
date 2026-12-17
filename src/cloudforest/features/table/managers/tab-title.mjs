// ---------- the page's title follows the screen: "Choose a game", the game on the stump, or its end ----------
import { main, end, table, pageDocument } from "../../../board-page.mjs";
import { setupDialogElement } from "../../setup/managers/setup.mjs";
import { GAME_LAST_CARD } from "../../../engine/offer.mjs";
import { word, gameName } from "../../../adapters/script-words.mjs";

export function initializeTabTitle() {
	new MutationObserver(titleNow).observe(main, {
		attributes: true,
		attributeFilter: ["data-screen"],
	});
	titleNow();
}

function titleNow() {
	const screenNow = main.dataset.screen;
	const g =
		(screenNow === "setup"
			? setupDialogElement?.dataset.game
			: screenNow === "end"
				? end?.dataset.game
				: table.dataset.game) || GAME_LAST_CARD;
	const t =
		screenNow === "setup"
			? word("setup.stepGame")
			: screenNow === "end"
				? gameName(g)
				: word("site.title", { game: gameName(g) });
	pageDocument.title = word("site.tabTitle", {
		title: t,
		site: word("site.name"),
	});
}
