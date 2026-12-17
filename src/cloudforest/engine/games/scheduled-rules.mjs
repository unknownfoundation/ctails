// Compose the same engine rules for build and native game runs.
import { GAME } from "../offer.mjs";
import { clockwiseSeat, handZone } from "../hands.mjs";
import { prepareRankedGame } from "../questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions,
	findFlashBoardSize,
	prepareFlash,
} from "./flash-supply.mjs";
import { createLastCardGame } from "./game-last-card.mjs";
import { createLadderGame } from "./game-ladder.mjs";
import { createFlashGame } from "./game-flash.mjs";

export const lastCardGame = createLastCardGame({
	GAME,
	clockwiseSeat,
	handZone,
	prepareRankedGame,
});
export const ladderGame = createLadderGame({
	GAME,
	clockwiseSeat,
	prepareRankedGame,
});
export const flashGame = createFlashGame({
	GAME,
	clockwiseSeat,
	flashBoardQuestions: selectFlashBoardQuestions,
	flashBoardSize: findFlashBoardSize,
	prepareFlash,
});
