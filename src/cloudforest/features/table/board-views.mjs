// The deferred classic script registers its existing view and rule factories when requested.
import { resolveLayoutSettings } from "./engine/layout/layout-settings.mjs";

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { writeBoardViews } from "../../adapters/board-script.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildNumberedLastCardCopies } from "../../engine/card-places.mjs";
import {
	renderCollectAim,
	renderCollectFace,
} from "../../shared/collect-face.mjs";
import { renderLastCardFace } from "../../shared/last-card-face.mjs";
import { readSeatMeasurements } from "./adapters/seat-measurements.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import { buildFlashGame } from "./engine/games/game-flash.mjs";
import {
	buildLadderGame,
	findLadderWeight,
} from "./engine/games/game-ladder.mjs";
import { buildLastCardGame } from "./engine/games/game-last-card.mjs";
import { calculateStackedFlashBoard } from "./engine/layout/flash-board.mjs";
import { calculateTableLayout } from "./engine/layout/table-layout.mjs";
import {
	calculateDeckSpotlight,
	calculateHandSpotlight,
	calculateTableLights,
} from "./engine/layout/table-lights.mjs";
import { buildTableScene } from "./engine/table-scene.mjs";
import { buildTableBoardView } from "./managers/board-presentation.mjs";
import {
	buildCollectBoardPresentation,
	buildFlashBoardPresentation,
	buildLadderBoardPresentation,
	buildLastCardBoardPresentation,
} from "./managers/game-board-presentation.mjs";
import { applyTableActionFocus } from "./managers/turn-focus.mjs";

export const buildDeferredGames = () => {
	return {
		[GAME.lastCard]: buildLastCardGame(),
		[GAME.ladder]: buildLadderGame(),
		ladderWeight: findLadderWeight,
		[GAME.flash]: buildFlashGame(),
		flashPoints: calculateFlashPoints,
	};
};

const buildBoardViews = () => {
	return {
		scene: buildTableScene,
		applyTableActionFocus,
		layout: {
			resolveLayoutSettings,
			deckSpotlight: calculateDeckSpotlight,
			handSpotlight: calculateHandSpotlight,
			calculateTableLayout,
			calculateStackedFlashBoard,
			seatMeasurements: readSeatMeasurements,
			tableLights: calculateTableLights,
		},
		renderLastCardFace,
		buildNumberedLastCardCopies,
		renderCollectFace,
		renderCollectAim,
		escape: formatHtmlText,
		view: buildTableBoardView,
		deferredGames: buildDeferredGames,
		render: {
			[GAME.lastCard]: buildLastCardBoardPresentation,
			[GAME.collect]: buildCollectBoardPresentation,
			[GAME.ladder]: buildLadderBoardPresentation,
			[GAME.flash]: buildFlashBoardPresentation,
		},
	};
};

export const startBoardViews = () => {
	writeBoardViews(buildBoardViews);
};
