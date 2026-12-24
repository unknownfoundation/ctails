import assert from "node:assert/strict";
import { it } from "node:test";
import {
	planPlayedGames,
	readPlayedGameInputs,
} from "../../../../report/played-games/matrix-cells.mjs";

const GAME_INDEX_BOUND_PATTERN = /game index.*0 through 199/i;

it("replays an exact cell at an index beyond the default batch and validates explicit bounds", () => {
	const inputs = readPlayedGameInputs();
	const cell = "ladder/2/5/cost/aloud/60/right/0.5/none/strategic/plain";
	const replay = { cell, seed: "23", "game-index": "200" };
	const plan = planPlayedGames(inputs, replay);
	const explicit = planPlayedGames(inputs, { ...replay, games: "201" });
	assert.equal(plan.gameIndex, 200);
	assert.equal(plan.seed, 23);
	assert.equal(plan.cells.length, 1);
	assert.equal(plan.cells[0].id, cell);
	assert.deepEqual(plan.cells, explicit.cells);
	assert.throws(
		() => planPlayedGames(inputs, { ...replay, games: "200" }),
		GAME_INDEX_BOUND_PATTERN,
	);
});
