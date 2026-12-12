// Challenge the runner with a shortened bound and a scripted Collect turn.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	forestRunInputs,
	planForestRuns,
	prepareRunCell,
} from "../../../scripts/lib/forest-run-cells.mjs";
import { playForestGame } from "../../../scripts/lib/forest-run-game.mjs";
import { answerOutcome } from "../../../scripts/lib/forest-run-player.mjs";
import { createSeededRandom as seeded } from "../../../src/shared/adapters/random.mjs";

describe("Forest played-game measurements", () => {
	it("7.08 uses the accuracy endpoints and repeats a mixed seeded answer sequence", () => {
		const rates = [0, 0.3, 0.6, 1];
		const draw = () => rates.map((rate) => answerOutcome(rate, () => 0.5));
		assert.deepEqual(draw(), ["wrong", "wrong", "right", "right"]);
		const replay = () => {
			const random = seeded(23);
			return Array.from({ length: 20 }, (_, index) =>
				answerOutcome(rates[index % rates.length], random),
			);
		};
		assert.deepEqual(replay(), replay());
		assert.ok(replay().includes("right") && replay().includes("wrong"));
	});

	it("7.11 a Collect game that exceeds its allotted turns has exact replay coordinates", () => {
		const inputs = forestRunInputs();
		for (const seats of ["2", "3", "4"]) {
			const plan = planForestRuns(inputs, {
				game: "collect",
				seats,
				setting: "5",
				areas: "storage",
				way: "aloud",
				timer: "60",
			});
			const [cell] = plan.cells;
			const prepared = prepareRunCell(inputs, cell);
			const replay = { seed: 23, gameIndex: 0, turnBound: 0 };
			assert.throws(
				() => playForestGame(cell, prepared, inputs.settings, replay),
				(error) => {
					const { details } = error;
					assert.deepEqual(
						[details.cell, details.seed, details.gameIndex],
						[cell.id, 23, 0],
					);
					assert.equal(details.invariant, "turn bound");
					assert.equal(details.expected, 0);
					assert.equal(details.actual, 1);
					assert.ok(details.step > 0);
					return true;
				},
			);
		}
	});

	it("7.15 divides all configured Flash boards equally among occupied positions", () => {
		const inputs = forestRunInputs();
		for (const [seats, expected] of [
			[1, 20],
			[2, 20],
			[3, 30],
			[4, 40],
		]) {
			const [cell] = planForestRuns(inputs, {
				game: "flash",
				seats: String(seats),
				areas: "cost",
				timer: "60",
			}).cells;
			const trial = playForestGame(
				cell,
				prepareRunCell(inputs, cell),
				inputs.settings,
				{ seed: 23, gameIndex: 0 },
			);
			assert.equal(trial.reason, "board-empty");
			assert.equal(trial.completedTurns, expected);
			assert.deepEqual(
				Object.values(trial.activity.turns),
				Array(seats).fill(expected / seats),
			);
		}
	});

	it("resumes a timed question on a new clock origin without changing the next action", () => {
		const inputs = forestRunInputs();
		const [cell] = planForestRuns(inputs, {
			game: "last-card",
			seats: "2",
			setting: "6",
			areas: "storage",
			timer: "60",
			stress: "restore",
		}).cells;
		const trial = playForestGame(
			cell,
			prepareRunCell(inputs, cell),
			inputs.settings,
			{ seed: 0, gameIndex: 0 },
		);
		assert.ok(trial.completedTurns > 0);
		assert.ok(trial.activity.counts.restores > 0);
	});

	for (const [seats, gameIndex, kingSeat, owingSeat] of [
		["3", 13, "3", "2"],
		["4", 3, "4", "3"],
	]) {
		it(
			"ends at seat " +
				owingSeat +
				" when seat " +
				kingSeat +
				" answers the king with no deck left (seed 0, game " +
				gameIndex +
				")",
			() => {
				const inputs = forestRunInputs();
				const [cell] = planForestRuns(inputs, {
					game: "last-card",
					seats,
					setting: "6",
					timer: "60",
				}).cells;
				const prepared = prepareRunCell(inputs, cell);
				const { legalActions } = prepared.engine;
				let end;
				prepared.engine.legalActions = (table) => {
					if (table.endReason) {
						const { seat, placeId, outcome } = table.results.at(-1);
						const { rank, suit } = table.cardPlaces[placeId];
						end = {
							seat,
							rank,
							suit,
							outcome,
							next: table.turnSeat,
							owed: table.owed[owingSeat],
							stock: table.zones.deck.length,
						};
					}
					return legalActions(table);
				};
				const trial = playForestGame(cell, prepared, inputs.settings, {
					seed: 0,
					gameIndex,
				});
				assert.equal(trial.reason, "decks-spent");
				assert.deepEqual(end, {
					seat: kingSeat,
					rank: "K",
					suit: "acorn",
					outcome: "right",
					next: owingSeat,
					owed: [{ reason: "king", count: 2 }],
					stock: 0,
				});
			},
		);
	}
});
