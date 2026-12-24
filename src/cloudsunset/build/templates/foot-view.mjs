// The foot: the family's one design (src/shared/build/foot.mjs) in this page's dress, one row centred on the page's axis
// (the family's two lines, the maker as words, About this page as the quiet raised button), under this page's own
// scene of the sun set and the heron asleep: the half sun and its light on the ground are shapes of foot.css.

const renderFootScene = (
	drawing,
) => `<div class="close-scene" aria-hidden="true">
    <div class="foot-sun"></div>
    <div class="foot-ground"><span class="foot-ray ray-long"></span><span class="foot-ray ray-middle"></span><span class="foot-ray ray-short"></span></div>
    ${drawing("heron-asleep")}
  </div>`;

const renderFoot = (
	buildStamp,
	templatePath,
	{ siteFoot, drawing, about, used, readRawWord, renderLeavingMark },
) =>
	siteFoot({
		templatePath,
		...buildStamp,
		aboutWords: about,
		used,
		scene: renderFootScene(drawing),
		newTab: readRawWord("common.newTab"),
		classNames: " site-foot",
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ' aria-haspopup="dialog" aria-controls="about"',
	});

export { renderFoot };
