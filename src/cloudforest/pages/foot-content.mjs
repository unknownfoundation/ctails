import { renderFoot } from "../features/foot/foot.mjs";
import { renderFootScene } from "../../shared/build/foot.mjs";
import { drawing } from "./drawings.mjs";
import { T, ABOUT, siteWord, used, wordSpan } from "./locales.mjs";

export const renderPageFoot = (options) =>
	renderFoot({
		...options,
		scene: renderFootScene(drawing("foot-scene")),
		aboutTitle: T("about.title"),
		ABOUT,
		used,
		newTab: siteWord("common.newTab"),
		wordJoiner: () => wordSpan("link.wordJoiner"),
	});
