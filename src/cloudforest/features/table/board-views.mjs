// The deferred classic script registers its existing view and rule factories when requested.
import { numberLastCardCopies } from "./engine/deck/card-places.mjs";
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
import { collectFace, collectAim } from "../../shared/collect-face.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { drawTableBoard } from "./managers/board-presentation.mjs";
import {
	drawCollectBoard,
	drawFlashBoard,
	drawLadderBoard,
	drawLastCardBoard,
} from "./managers/game-board-presentation.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { createLastCardGame } from "./engine/games/game-last-card.mjs";
import {
	createLadderGame,
	findLadderWeight,
} from "./engine/games/game-ladder.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import {
	createFlashGame,
	findFlashQuestionForSlot,
} from "./engine/games/game-flash.mjs";
import { publishBoardViews } from "./adapters/board-script.mjs";
import { clockwiseSeat, handZone } from "./engine/hands.mjs";
import { prepareRankedGame } from "./engine/questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions,
	findFlashBoardSize,
	prepareFlash,
} from "./engine/games/flash-supply.mjs";

const scheduledInputs = {
	GAME,
	clockwiseSeat,
	handZone,
	prepareRankedGame,
	flashBoardQuestions: selectFlashBoardQuestions,
	flashBoardSize: findFlashBoardSize,
	prepareFlash,
};

export function startBoardViews() {
	publishBoardViews(createBoardViews);
}

function createBoardViews() {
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
		numberLastCardCopies,
		collectFace,
		collectAim,
		escape: formatHtmlText,
		view: drawTableBoard,
		scheduled: createScheduledGames,
		render: {
			[GAME.lastCard]: drawLastCardBoard,
			[GAME.collect]: drawCollectBoard,
			[GAME.ladder]: drawLadderBoard,
			[GAME.flash]: drawFlashBoard,
		},
	};
}

export function createScheduledGames(inputs = scheduledInputs) {
	return {
		[inputs.GAME.lastCard]: createLastCardGame(inputs),
		ladder: createLadderGame(inputs),
		ladderWeight: findLadderWeight,
		flash: createFlashGame(inputs),
		flashPoints: calculateFlashPoints,
	};
}

export { findFlashQuestionForSlot };
