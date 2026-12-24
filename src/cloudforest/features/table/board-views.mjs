// The deferred classic script registers its existing view and rule factories when requested.
import { buildNumberedLastCardCopies } from "./engine/deck/card-places.mjs";
import { buildTableScene } from "./managers/scene-presentation.mjs";
import { focusAfterTableAction } from "./managers/table-focus.mjs";
import {
	calculateDeckSpotlight,
	calculateHandSpotlight,
	calculateTableLights,
} from "./engine/layout/table-lights.mjs";
import { buildSeatCountKey } from "./engine/layout/table-geometry.mjs";
import { calculateTableLayout } from "./engine/layout/table-layout.mjs";
import { resolveLayoutSettings } from "../../engine/layout-settings.mjs";
import { measureSeats } from "./adapters/seat-measurements.mjs";
import { renderLastCardFace } from "../../shared/last-card-face.mjs";
import {
	renderCollectFace,
	renderCollectAim,
} from "../../shared/collect-face.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { buildTableBoardView } from "./managers/board-presentation.mjs";
import {
	buildCollectBoardPresentation,
	buildFlashBoardPresentation,
	buildLadderBoardPresentation,
	buildLastCardBoardPresentation,
} from "./managers/game-board-presentation.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildLastCardGame } from "./engine/games/game-last-card.mjs";
import {
	buildLadderGame,
	findLadderWeight,
} from "./engine/games/game-ladder.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import {
	buildFlashGame,
	findFlashQuestionForSlot,
} from "./engine/games/game-flash.mjs";
import { writeBoardViews } from "./adapters/board-script.mjs";
import { findClockwiseSeat, formatHandZone } from "./engine/hands.mjs";
import { buildRankedSupply } from "./engine/questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions,
	findFlashBoardSize,
	buildFlashSupply,
} from "./engine/games/flash-supply.mjs";

const scheduledInputs = {
	GAME,
	findClockwiseSeat,
	formatHandZone,
	buildRankedSupply,
	flashBoardQuestions: selectFlashBoardQuestions,
	flashBoardSize: findFlashBoardSize,
	buildFlashSupply,
};

export function startBoardViews() {
	writeBoardViews(buildBoardViews);
}

function buildBoardViews() {
	return {
		scene: buildTableScene,
		focusAfterTableAction,
		layout: {
			deckSpotlight: calculateDeckSpotlight,
			buildSeatCountKey,
			handSpotlight: calculateHandSpotlight,
			calculateTableLayout,
			resolveLayoutSettings,
			seatMeasurements: measureSeats,
			tableLights: calculateTableLights,
		},
		renderLastCardFace,
		buildNumberedLastCardCopies,
		renderCollectFace,
		renderCollectAim,
		escape: formatHtmlText,
		view: buildTableBoardView,
		scheduled: buildScheduledGames,
		render: {
			[GAME.lastCard]: buildLastCardBoardPresentation,
			[GAME.collect]: buildCollectBoardPresentation,
			[GAME.ladder]: buildLadderBoardPresentation,
			[GAME.flash]: buildFlashBoardPresentation,
		},
	};
}

export function buildScheduledGames(inputs = scheduledInputs) {
	return {
		[inputs.GAME.lastCard]: buildLastCardGame(inputs),
		ladder: buildLadderGame(inputs),
		ladderWeight: findLadderWeight,
		flash: buildFlashGame(inputs),
		flashPoints: calculateFlashPoints,
	};
}

export { findFlashQuestionForSlot };
