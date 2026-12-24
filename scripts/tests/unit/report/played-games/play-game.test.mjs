// Challenge the runner with a shortened bound and a scripted Collect turn.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	planPlayedGames,
	prepareGameCell,
	readPlayedGameInputs,
} from "../../../../report/played-games/matrix-cells.mjs";
import { playGame } from "../../../../report/played-games/play-game.mjs";

describe("Forest played-game measurements", () => {
	it("a Collect game that exceeds its allotted turns has exact replay coordinates", () => {
		const inputs = readPlayedGameInputs();
		for (const seats of ["2", "3", "4"]) {
			const plan = planPlayedGames(inputs, {
				game: "collect",
				seats,
				setting: "5",
				areas: "storage",
				way: "aloud",
				timer: "60",
			});
			const [cell] = plan.cells;
			const prepared = prepareGameCell(inputs, cell);
			const replay = { seed: 23, gameIndex: 0, turnBound: 0 };
			assert.throws(
				() =>
					playGame(cell, prepared, { settings: inputs.settings, ...replay }),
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

	it("divides all configured Flash boards equally among occupied positions", () => {
		const inputs = readPlayedGameInputs();
		for (const [seats, expected] of [
			[1, 20],
			[2, 20],
			[3, 30],
			[4, 40],
		]) {
			const [cell] = planPlayedGames(inputs, {
				game: "flash",
				seats: String(seats),
				areas: "cost",
				timer: "60",
			}).cells;
			const trial = playGame(cell, prepareGameCell(inputs, cell), {
				settings: inputs.settings,
				seed: 23,
				gameIndex: 0,
			});
			assert.equal(trial.reason, "board-empty");
			assert.equal(trial.completedTurns, expected);
			assert.deepEqual(
				Object.values(trial.activity.turns),
				Array(seats).fill(expected / seats),
			);
		}
	});

	it("resumes a timed question on a new clock origin without changing the next action", () => {
		const inputs = readPlayedGameInputs();
		const [cell] = planPlayedGames(inputs, {
			game: "last-card",
			seats: "2",
			setting: "6",
			areas: "storage",
			timer: "60",
			stress: "restore",
		}).cells;
		const trial = playGame(cell, prepareGameCell(inputs, cell), {
			settings: inputs.settings,
			seed: 0,
			gameIndex: 0,
		});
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
				const inputs = readPlayedGameInputs();
				const [cell] = planPlayedGames(inputs, {
					game: "last-card",
					seats,
					setting: "6",
					timer: "60",
				}).cells;
				const prepared = prepareGameCell(inputs, cell);
				const { listLegalActions } = prepared.engine;
				let end;
				prepared.engine.listLegalActions = (table) => {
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
					return listLegalActions(table);
				};
				const trial = playGame(cell, prepared, {
					settings: inputs.settings,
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

it("wraps an incremented maximum seed to the same game as seed zero", () => {
	const inputs = readPlayedGameInputs();
	const [cell] = planPlayedGames(inputs, {
		game: "flash",
		seats: "1",
		areas: "cost",
		timer: "60",
	}).cells;
	const first = playGame(cell, prepareGameCell(inputs, cell), {
		settings: inputs.settings,
		seed: 0,
		gameIndex: 0,
	});
	const wrapped = playGame(cell, prepareGameCell(inputs, cell), {
		settings: inputs.settings,
		seed: 4294967295,
		gameIndex: 1,
	});
	assert.deepEqual(wrapped, { ...first, seed: 4294967295, gameIndex: 1 });
});

const MUST_OWN_TABLE_PATTERN = /must own its table/;

it("advances only a candidate table owned by its engine", () => {
	const configured = readPlayedGameInputs();
	const [cell] = planPlayedGames(configured, {
		game: "flash",
		seats: "2",
		way: "aloud",
		timer: "120",
	}).cells;
	const { engine, draft } = prepareGameCell(configured, cell);
	const inputs = { seed: 7, tableId: "candidate", now: 0 };
	const candidate = engine.startCandidate(draft, inputs).table;
	const other = engine.start(draft, inputs).table;
	const action = {
		...engine
			.listLegalActions(candidate)
			.find((move) => move.type === "choose"),
		tableId: "candidate",
		revision: 0,
		now: 0,
	};
	assert.throws(
		() => engine.advanceCandidate(other, action),
		new RegExp(MUST_OWN_TABLE_PATTERN),
	);
	assert.doesNotThrow(() =>
		assert.equal(engine.advanceCandidate(candidate, action).table.revision, 1),
	);
});

it("finishes Last card when the starter has reopened the round and another seat is still owed a turn", () => {
	const inputs = readPlayedGameInputs();
	const [cell] = planPlayedGames(inputs, {
		game: "last-card",
		seats: "2",
		setting: "6",
		decks: "1",
		way: "pick",
		timer: "120",
		accuracy: "right",
		fraction: "0.5",
		timeout: "none",
		strategy: "strategic",
		stress: "plain",
	}).cells;
	const trial = playGame(cell, prepareGameCell(inputs, cell), {
		settings: inputs.settings,
		seed: 20261222,
		gameIndex: 0,
	});
	assert.equal(trial.reason, "empty-hand");
});
