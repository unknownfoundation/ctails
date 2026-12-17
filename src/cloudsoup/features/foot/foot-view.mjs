// The footer follows the main column because the side column stays fixed for the full window height.
import {
	renderFoot as renderSiteFoot,
	renderFootScene,
} from "../../../shared/build/foot.mjs";
import {
	ABOUT_WORDS,
	readRawWord,
	usedWordKeys,
} from "../../pages/locales.mjs";
import { renderLeavingMark } from "../../pages/outward-links.mjs";
import { drawing } from "../../pages/drawings.mjs";

const renderFoot = (pagePath, buildStamp, templatePath) =>
	renderSiteFoot({
		templatePath,
		...buildStamp,
		page: pagePath,
		ABOUT: ABOUT_WORDS,
		used: usedWordKeys,
		scene: renderFootScene(drawing("foot-scene")),
		newTab: readRawWord("common.newTab"),
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ' hidden aria-haspopup="dialog" aria-controls="about"',
	});

export { renderFoot };
