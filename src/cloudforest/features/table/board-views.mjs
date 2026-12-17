// The deferred classic script registers its existing view and rule factories when requested.
import { numberLastCardCopies } from "../../engine/deck/card-places.mjs";
import { createBoardScene } from "./managers/table-scene.mjs";
import { focusAfterTableAction } from "./managers/table-focus.mjs";
import {
	calculateDeckSpotlight,
	calculateHandSpotlight,
	calculateTableLights,
} from "./managers/table-lights.mjs";
import { buildSeatCountKey } from "./managers/table-geometry.mjs";
import { layoutTable } from "./managers/table-layout.mjs";
import { measureSeats } from "./managers/seat-measurements.mjs";
import { renderLastCardFace } from "./views/last-card-face.mjs";
import { collectFace, collectAim } from "./views/collect-face.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { boardView } from "./views/board-view.mjs";
import { lastCardBoard } from "./views/last-card-board.mjs";
import { renderCollectBoard } from "./views/collect-board.mjs";
import { renderLadderBoard } from "./views/ladder-board.mjs";
import { flashBoard } from "./views/flash-board.mjs";
import { GAME } from "../../engine/offer.mjs";
import { createLastCardGame } from "../../engine/games/game-last-card.mjs";
import {
	createLadderGame,
	findLadderWeight,
} from "../../engine/games/game-ladder.mjs";
import {
	createFlashGame,
	calculateFlashPoints,
} from "../../engine/games/game-flash.mjs";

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
		escape: formatHtmlText,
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

function createScheduledGames(inputs) {
	return {
		[inputs.GAME.lastCard]: createLastCardGame(inputs),
		ladder: createLadderGame(inputs),
		ladderWeight: findLadderWeight,
		flash: createFlashGame(inputs),
		flashPoints: calculateFlashPoints,
	};
}
