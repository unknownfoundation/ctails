// Drive every game through legal actions and through the saved-game reader at every live position.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	openSeededTable,
	seededCards,
} from "../../support/cloudforest/seeded-table-opening.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { buildCheckpointStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { flashGame as flash } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import {
	pickSeededAction,
	storeFixture,
	storedSnapshot,
} from "../../support/cloudforest/fixtures.mjs";

const STEP_INTERVAL_MS = 1000;

const SEEDS = [17, 42, 93];
const LAST_CARD_SEEDS = [14, 21, 42];
const BOUND = 1000;

function checkpoint(engine, table) {
	const store = storeFixture();
	const saved = buildCheckpointStore({
		store,
		isCheckpointValid: engine.isCheckpointValid,
		exclusive: (read) => read(),
	});
	saved.saveCheckpointTransition(null, { table, events: [] });
	return { snapshot: storedSnapshot(store), saved };
}

function verifyCheckpoint(engine, table) {
	const { snapshot, saved } = checkpoint(engine, table);
	const label = table.tableId + " revision " + table.revision;
	assert.equal(engine.isCheckpointValid(snapshot), true, label);
	const restored = saved.loadPlayCheckpoint().table;
	assert.ok(restored, label);
	const resumed = engine.applyTableAction(restored, {
		type: "resume",
		tableId: table.tableId,
		revision: restored.revision,
		now: table.runningSince,
	});
	assert.notEqual(resumed.table, restored, label);
	assert.deepEqual(
		engine.listLegalActions(resumed.table),
		engine.listLegalActions(table),
		label,
	);
}

describe("Playing and restoring a table", () => {
	for (const game of [lastCardGame, ladder, collect, flash])
		for (const seed of game === lastCardGame ? LAST_CARD_SEEDS : SEEDS) {
			it(
				"N079 " +
					game.id +
					" preserves legal moves through restore and emits one terminal event, seed " +
					seed,
				(t) => {
					const start = openSeededTable(game, seed);
					const { engine } = start;
					const random = buildSeededRandom(seed);
					let table = start.table;
					let moves = 0;
					while (!table.endReason && moves < BOUND) {
						verifyCheckpoint(engine, table);
						const available = engine.listLegalActions(table);
						let action = pickSeededAction(available, table, random);
						if (game === lastCardGame) {
							const priorities = [
								"queen",
								"number",
								"ace",
								"jack",
								"joker",
								"king",
							];
							const hand = table.zones["hand:" + table.turnSeat];
							const fitting = available
								.filter((action) => action.type === "play")
								.toSorted(
									(first, second) =>
										priorities.indexOf(table.cardPlaces[first.id].kind) -
										priorities.indexOf(table.cardPlaces[second.id].kind),
								);
							const right = seededCards.find(
								(card) => card.id === table.question?.id,
							)?.right;
							action =
								fitting[0] ??
								available.find(
									(move) =>
										move.type === "nameSuit" &&
										hand.some((id) => table.cardPlaces[id].suit === move.suit),
								) ??
								available.find(
									(move) =>
										["nameSuit", "remove", "next", "show"].includes(
											move.type,
										) ||
										move.type === "confirm" ||
										(move.type === "mark" && move.outcome === "right") ||
										(move.type === "pick" &&
											right?.includes(move.choice) &&
											!table.question.picks.includes(move.choice)),
								) ??
								action;
						}
						if (game === collect) {
							const target = table.collect.aims[table.turnSeat][0];
							const useful = (id) =>
								table.cardPlaces[id].service === target ||
								table.cardPlaces[id].kind === "joker";
							action =
								available.find(
									(move) =>
										move.type === "take" &&
										useful(move.id ?? table.zones.deck[0]),
								) ??
								available.find(
									(move) => move.type === "take" && move.source === "deck",
								) ??
								available.find(
									(move) => move.type === "pay" && !useful(move.id),
								) ??
								available.find((move) => move.type === "pay") ??
								available.find(
									(move) =>
										move.type === "next" ||
										(move.type === "mark" && move.outcome === "right"),
								) ??
								action;
						}
						assert.ok(action, table.phase);
						const elapsed =
							action.type === "clock" ? table.answerLeftMs : STEP_INTERVAL_MS;
						const next = engine.applyTableAction(table, {
							...action,
							tableId: table.tableId,
							revision: table.revision,
							now: table.runningSince + elapsed,
						});
						assert.notEqual(next.table, table, JSON.stringify(action));
						const ending = next.table.endReason;
						const terminalEvents = next.events.filter(
							(event) => event.type === "ended",
						);
						const label = table.tableId + " revision " + next.table.revision;
						assert.deepEqual(
							terminalEvents,
							ending
								? [{ type: "ended", reason: ending, report: next.table.report }]
								: [],
							label +
								(ending
									? " must emit its terminal event"
									: " must still be live"),
						);
						if (ending)
							assert.equal(next.table.revision, table.revision + 1, label);
						table = next.table;
						moves++;
					}
					assert.ok(
						moves > 0 && table.endReason,
						game.id + " exceeded " + BOUND + " moves",
					);
					t.diagnostic(moves + " checkpoints, ending " + table.endReason);
				},
			);
		}
	it("rejects a saved position with two owners for one card", () => {
		const { engine, table } = openSeededTable(ladder, SEEDS[0]);
		table.zones.extra = [table.zones.deck[0]];
		const { snapshot, saved } = checkpoint(engine, table);
		assert.equal(engine.isCheckpointValid(snapshot), false);
		assert.deepEqual(saved.loadPlayCheckpoint(), { table: null, events: [] });
	});
});
