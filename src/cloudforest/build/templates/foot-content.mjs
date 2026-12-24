import { renderFoot } from "../../features/foot/foot.mjs";
import { renderFootScene } from "../../../shared/build/foot.mjs";
import { drawing } from "../content/drawings.mjs";
import {
	renderWord,
	aboutWords,
	readSiteWord,
	used,
	renderWordSpan,
} from "../content/locales.mjs";

export const renderPageFoot = (options) =>
	renderFoot({
		...options,
		scene: renderFootScene(drawing("foot-scene")),
		aboutTitle: renderWord("about.title"),
		aboutWords,
		used,
		newTab: readSiteWord("common.newTab"),
		wordJoiner: () => renderWordSpan("link.wordJoiner"),
	});
