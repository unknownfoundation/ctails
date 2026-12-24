// A spent-supply fixture exercises report classification independently of the live refill rule.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizePlayedGames } from "../../../../report/played-games/played-games-report.mjs";

const UNKNOWN_END_REASON_PATTERN = /Unknown end reason/;

const seats = ["seat-0", "seat-1"];

const first = "seat-0";

const second = "seat-1";

const FINISHES = ["top", "supply-exhausted", "board-empty"];

const trial = (reason, completedTurns, { winners, step = 12 }) => {
	return {
		reason,
		completedTurns,
		activeMs: completedTurns * 60_000,
		winners,
		seed: 4,
		gameSeed: 8,
		gameIndex: 0,
		step,
		activity: {},
	};
};

describe("Played Games report", () => {
	it("separate goal, finite fixture supply, board and unfinished trials", () => {
		const row = summarizePlayedGames(seats, [
			trial(FINISHES[0], 3, { winners: [first] }),
			trial(FINISHES[1], 5, { winners: [second] }),
			trial(FINISHES[2], 4, { winners: [first] }),
			trial(null, 90, { winners: [], step: 300 }),
		]);
		assert.deepEqual(
			[
				row.games,
				row.finished,
				row.goal,
				row.spentSupply,
				row.spentBoard,
				row.unfinished,
			],
			[4, 3, 1, 1, 1, 1],
		);
		assert.deepEqual(row.turns, { least: 3, median: 4, p90: 5, most: 5 });
		assert.deepEqual(row.minutes, { least: 3, median: 4, p90: 5, most: 5 });
		assert.deepEqual(row.winShare, { [first]: 2 / 3, [second]: 1 / 3 });
		assert.deepEqual(row.cutoffs, [
			{ seed: 4, gameSeed: 8, gameIndex: 0, step: 300, completedTurns: 90 },
		]);
	});

	it("gives one win to an outright first and divides one equally among tied firsts", () => {
		const row = summarizePlayedGames(seats, [
			trial("top", 3, { winners: [first] }),
			trial("top", 4, { winners: [first, second] }),
		]);
		assert.deepEqual(row.winShare, { [first]: 0.75, [second]: 0.25 });
		assert.equal(row.ties, 1);
	});

	it("rejects an unknown terminal reason", () => {
		assert.throws(
			() =>
				summarizePlayedGames(seats, [
					trial("unreported-finish", 3, { winners: [first] }),
				]),
			UNKNOWN_END_REASON_PATTERN,
		);
	});
});
