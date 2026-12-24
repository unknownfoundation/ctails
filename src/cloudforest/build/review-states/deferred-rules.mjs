// Build reviews and the simulator use the same factories as the deferred table.
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildScheduledGames } from "../../deferred-table.mjs";

export const {
	[GAME.lastCard]: lastCardGame,
	ladder: ladderGame,
	flash: flashGame,
} = buildScheduledGames();
