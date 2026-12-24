import assert from "node:assert/strict";
import { it } from "node:test";
import {
	planPlayedGames,
	readPlayedGameInputs,
	prepareGameCell,
} from "../../../../report/played-games/matrix-cells.mjs";

const GAME_INDEX_BOUND_PATTERN = /game index.*0 through 199/i;

it("replays an exact cell at an index beyond the default batch and validates explicit bounds", () => {
	const inputs = readPlayedGameInputs();
	const oldCell = "ladder/2/5/cost/aloud/60/right/0.5/none/strategic/plain";
	const cell = `${oldCell}/2`;
	const replay = { cell, seed: "23", "game-index": "200" };
	const plan = planPlayedGames(inputs, replay);
	const explicit = planPlayedGames(inputs, { ...replay, games: "201" });
	assert.equal(plan.gameIndex, 200);
	assert.equal(plan.seed, 23);
	assert.equal(plan.cells.length, 1);
	assert.equal(plan.cells[0].id, cell);
	assert.deepEqual(plan.cells, explicit.cells);
	assert.deepEqual(
		planPlayedGames(inputs, { ...replay, cell: oldCell }).cells,
		plan.cells,
	);
	assert.throws(
		() => planPlayedGames(inputs, { ...replay, games: "200" }),
		GAME_INDEX_BOUND_PATTERN,
	);
});

it("plays every offered deck count for each card-game seat and way, and replays the chosen count", () => {
	const inputs = readPlayedGameInputs();
	const { cells } = planPlayedGames(inputs, { matrix: true, games: "1" });
	for (const game of ["ladder", "last-card", "collect"]) {
		const rule = inputs.book.games[game];
		for (const seats of rule.seats) {
			for (const way of rule.ways) {
				const matching = cells.filter(
					(cell) =>
						cell.game === game &&
						cell.seats === seats &&
						cell.way === way &&
						cell.accuracy === "wrong" &&
						cell.timeout === "all",
				);
				assert.deepEqual(
					[...new Set(matching.map((cell) => cell.decks))].sort(
						(a, b) => a - b,
					),
					[1, 2, 3],
				);
				for (const cell of matching) {
					assert.equal(prepareGameCell(inputs, cell).draft.decks, cell.decks);
					const replay = planPlayedGames(inputs, { cell: cell.id, games: "1" });
					assert.deepEqual(replay.cells, [cell]);
				}
			}
		}
	}
	assert.ok(
		cells
			.filter((cell) => cell.game === "flash")
			.every((cell) => cell.decks === undefined),
	);
});
