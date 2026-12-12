// The footer follows the main column because the side column stays fixed for the full window height.
import {
	foot as renderSiteFoot,
	sceneOf,
} from "../../../../scripts/build/foot.mjs";
import { ABOUT_WORDS, renderWord, usedWordKeys } from "../../pages/locales.mjs";
import { renderLeavingMark } from "../../pages/outward-links.mjs";
import { drawing } from "../../pages/drawings.mjs";

const renderFoot = (pagePath, buildStamp) =>
	renderSiteFoot({
		...buildStamp,
		page: pagePath,
		ABOUT: ABOUT_WORDS,
		used: usedWordKeys,
		scene: sceneOf(drawing("foot-scene")),
		newTab: renderWord("common.newTab"),
		attrs: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttrs: ' hidden aria-haspopup="dialog" aria-controls="about"',
	});

export { renderFoot };
