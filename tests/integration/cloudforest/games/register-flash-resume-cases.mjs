import { startSoloFlashCheckpoint } from "../../../fixtures/cloudforest/flash-table-fixture.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	BOARD_SIZE,
	START_MS,
	makeCards,
	step,
	makeKeeper,
	makeTable,
} from "../../../fixtures/cloudforest/flash-table-fixture.mjs";

export const registerFlashResumeCases = () => {
	it("a conflict and resume preserve the time left on the answer", async () => {
		const { engine, draft, inputs } = makeTable({
			cards: makeCards(Array(BOARD_SIZE).fill("low")),
		});
		const entries = new Map();
		const { keeper: firstTab } = makeKeeper(entries);
		const { keeper: secondTab } = makeKeeper(entries);
		const { table: initial } = await firstTab.start({ engine, draft, inputs });
		const { table: open } = await firstTab.saveCheckpointTransition(
			initial,
			() => step({ engine, table: initial, type: "choose" }),
		);
		const { table: ticking } = await firstTab.saveCheckpointTransition(
			open,
			() =>
				step({ engine, table: open, type: "clock", options: { now: 110_000 } }),
		);
		await secondTab.saveCheckpointTransition(ticking, () =>
			step({
				engine,
				table: ticking,
				type: "pause",
				options: { now: 110_000 },
			}),
		);
		const { table: conflict, events } = await firstTab.saveCheckpointTransition(
			ticking,
			() => step({ engine, table: ticking, type: "pause" }),
		);
		const { table: resumed } = step({
			engine,
			table: conflict,
			type: "resume",
			options: {
				now: 210_000,
			},
		});
		const { table: continued, events: clockEvents } = step({
			engine,
			table: resumed,
			type: "clock",
			options: { now: 211_000 },
		});

		assert.equal(continued.answerLeftMs, 49_000);
		assert.deepEqual(
			events.map(({ type }) => type),
			["newerTableFound"],
		);
		assert.equal(continued.phase, "question");
		assert.deepEqual(clockEvents, []);
	});

	it("one Play on returns to the same board after reopening", async () => {
		const { engine, entries, table } =
			await startSoloFlashCheckpoint(BOARD_SIZE);
		entries.set(
			"cloudforest.table-checkpoint.flash",
			JSON.stringify({
				...table,
				savedAt: 0,
				covers: ["leave"],
				runningSince: null,
			}),
		);

		const { table: restored } = await makeKeeper(
			entries,
		).keeper.loadPlayCheckpoint(engine.isCheckpointValid);
		assert.deepEqual(restored.zones.laid, table.zones.laid);
		assert.ok(
			engine
				.listLegalActions(restored)
				.some((action) => action.type === "resume"),
			"Play on is unavailable directly after reopening from a legacy checkpoint",
		);
		const { table: resumed } = step({
			engine,
			table: restored,
			type: "resume",
			options: {
				now: START_MS + 2_000,
			},
		});
		assert.deepEqual(resumed.covers, []);
		assert.equal(resumed.phase, "choose");
	});
};
