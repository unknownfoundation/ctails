// A spent-supply fixture exercises report classification independently of the live refill rule.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeForestRuns } from "../../../scripts/lib/forest-run-report.mjs";

const SEATS = ["seat-0", "seat-1"];
const first = "seat-0";
const second = "seat-1";
const FINISHES = ["top", "supply-exhausted", "board-empty"];

function trial(reason, completedTurns, winners, step = 12) {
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
}

describe("Forest run report", () => {
	it("7.10 and R.A2 separate goal, finite fixture supply, board and unfinished trials", () => {
		const row = summarizeForestRuns(SEATS, [
			trial(FINISHES[0], 3, [first]),
			trial(FINISHES[1], 5, [second]),
			trial(FINISHES[2], 4, [first]),
			trial(null, 90, [], 300),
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

	it("7.09 gives one win to an outright first and divides one equally among tied firsts", () => {
		const row = summarizeForestRuns(SEATS, [
			trial("top", 3, [first]),
			trial("top", 4, [first, second]),
		]);
		assert.deepEqual(row.winShare, { [first]: 0.75, [second]: 0.25 });
		assert.equal(row.ties, 1);
	});

	it("rejects an unknown terminal reason", () => {
		assert.throws(
			() =>
				summarizeForestRuns(SEATS, [trial("unreported-finish", 3, [first])]),
			/Unknown end reason/,
		);
	});
});
