// The foot: the family's one design (src/shared/build/foot.mjs) in this page's dress, one row centred on the page's axis
// (the family's two lines, the maker as words, About this page as the quiet raised button), under this page's own
// scene of the sun set and the heron asleep: the half sun and its light on the ground are shapes of foot.css.
import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";

const renderFootScene = (
	renderDrawing,
) => `<div class="close-scene" aria-hidden="true">
    <div class="foot-sun"></div>
    <div class="foot-ground"><span class="foot-ray ray-long"></span><span class="foot-ray ray-middle"></span><span class="foot-ray ray-short"></span></div>
    ${renderDrawing("heron-asleep")}
  </div>`;

const renderFoot = (
	buildStamp,
	presentation,
	{ siteFoot, renderDrawing, about, used, readRawWord, renderLeavingMark },
) =>
	siteFoot({
		presentation,
		...buildStamp,
		aboutWords: about,
		recordWord: (key) => {
			used.add(key);
		},
		scene: renderFootScene(renderDrawing),
		newTab: readRawWord("common.newTab"),
		classNames: " site-foot",
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ` aria-haspopup="dialog" aria-controls="${ABOUT_SHEET_ID}"`,
	});

export { renderFoot };
