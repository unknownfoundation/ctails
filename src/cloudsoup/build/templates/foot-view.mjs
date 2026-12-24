// The footer follows the main column because the side column stays fixed for the full window height.
export const renderFoot = ({
	pagePath,
	buildStamp,
	templatePath,
	markup: {
		renderSiteFoot,
		renderFootScene,
		aboutWords,
		readRawWord,
		usedWordKeys,
		renderLeavingMark,
		drawing,
	},
}) =>
	renderSiteFoot({
		templatePath,
		...buildStamp,
		page: pagePath,
		aboutWords,
		used: usedWordKeys,
		scene: renderFootScene(drawing("foot-scene")),
		newTab: readRawWord("common.newTab"),
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ' hidden aria-haspopup="dialog" aria-controls="about"',
	});
