// Build reviews and the simulator use the same factories as the deferred table.
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildDeferredGames } from "../../deferred-table.mjs";

export const {
	[GAME.lastCard]: lastCardGame,
	[GAME.ladder]: ladderGame,
	[GAME.flash]: flashGame,
} = buildDeferredGames();
