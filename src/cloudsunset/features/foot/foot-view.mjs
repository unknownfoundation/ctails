// The foot: the family's one design (src/shared/build/foot.mjs) in this page's dress, one row centred on the page's axis
// (the family's two lines, the maker as words, About this page as the quiet raised button), under this page's own
// scene of the sun set and the heron asleep: the half sun and its light on the ground are shapes of foot.css.
import { renderFoot as siteFoot } from "../../../shared/build/foot.mjs";
import { drawing } from "../../pages/drawings.mjs";
import { renderLeavingMark } from "../register/views/entry-sources.mjs";
import {
	ABOUT_WORDS,
	usedWordKeys,
	readRawWord,
} from "../../pages/locales.mjs";

const renderFootScene = () => `<div class="close-scene" aria-hidden="true">
    <div class="foot-sun"></div>
    <div class="foot-ground"><span class="foot-ray ray-long"></span><span class="foot-ray ray-middle"></span><span class="foot-ray ray-short"></span></div>
    ${drawing("heron-asleep")}
  </div>`;

const renderFoot = (buildStamp, templatePath) =>
	siteFoot({
		templatePath,
		...buildStamp,
		ABOUT: ABOUT_WORDS,
		used: usedWordKeys,
		scene: renderFootScene(),
		newTab: readRawWord("common.newTab"),
		classNames: " site-foot",
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ' aria-haspopup="dialog" aria-controls="about"',
	});

export { renderFoot };
