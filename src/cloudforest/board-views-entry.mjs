// The deferred classic script registers its existing view and rule factories when requested.
import { createBoardScene } from "./managers/table/table-scene.mjs";
import { focusAfterTableAction } from "./managers/table/table-focus.mjs";
import {
	calculateDeckSpotlight,
	calculateHandSpotlight,
	calculateTableLights,
} from "./managers/scene/table-lights.mjs";
import { buildSeatCountKey } from "./managers/scene/table-geometry.mjs";
import { layoutTable } from "./managers/scene/table-layout.mjs";
import { measureSeats } from "./managers/scene/seat-measurements.mjs";
import {
	renderLastCardFace,
	numberLastCardCopies,
} from "./views/table/last-card-face.mjs";
import { collectFace, collectAim } from "./views/table/collect-face.mjs";
import { escapeHtmlValue } from "../shared/lib/escape.mjs";
import { boardView } from "./views/table/board-view.mjs";
import { lastCardBoard } from "./views/table/last-card-board.mjs";
import { renderCollectBoard } from "./views/table/collect-board.mjs";
import { renderLadderBoard } from "./views/table/ladder-board.mjs";
import { flashBoard } from "./views/table/flash-board.mjs";
import { GAME } from "./engine/offer.mjs";
import { createLastCardGame } from "./engine/games/game-last-card.mjs";
import {
	createLadderGame,
	findLadderWeight,
} from "./engine/games/game-ladder.mjs";
import {
	createFlashGame,
	calculateFlashPoints,
} from "./engine/games/game-flash.mjs";

function createScheduledGames(inputs) {
	return {
		[inputs.GAME.lastCard]: createLastCardGame(inputs),
		ladder: createLadderGame(inputs),
		ladderWeight: findLadderWeight,
		flash: createFlashGame(inputs),
		flashPoints: calculateFlashPoints,
	};
}

export function startBoardViews() {
	window.CTales ??= {};
	window.CTales.forestBoards = {
		scene: createBoardScene,
		focusAfterTableAction,
		layout: {
			deckSpotlight: calculateDeckSpotlight,
			findSeatsKey: buildSeatCountKey,
			handSpotlight: calculateHandSpotlight,
			layoutTable,
			seatMeasurements: measureSeats,
			tableLights: calculateTableLights,
		},
		renderLastCardFace,
		numberLastCardCopies,
		collectFace,
		collectAim,
		escape: escapeHtmlValue,
		view: boardView,
		scheduled: createScheduledGames,
		render: {
			[GAME.lastCard]: lastCardBoard,
			[GAME.collect]: renderCollectBoard,
			[GAME.ladder]: renderLadderBoard,
			[GAME.flash]: flashBoard,
		},
	};
}
