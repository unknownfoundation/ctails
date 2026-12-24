// The footer follows the main column because the side column stays fixed for the full window height.

import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";

export const renderFoot = ({
	pagePath,
	buildStamp,
	presentation,
	markup: {
		renderSiteFoot,
		renderFootScene,
		aboutWords,
		readRawWord,
		usedWordKeys,
		renderLeavingMark,
		renderDrawing,
	},
}) =>
	renderSiteFoot({
		presentation,
		...buildStamp,
		page: pagePath,
		aboutWords,
		recordWord: (key) => {
			usedWordKeys.add(key);
		},
		scene: renderFootScene(renderDrawing("foot-scene")),
		newTab: readRawWord("common.newTab"),
		attributes: ' id="foot"',
		mark: renderLeavingMark(),
		aboutClass: " about-open",
		aboutAttributes: ` hidden aria-haspopup="dialog" aria-controls="${ABOUT_SHEET_ID}"`,
	});
