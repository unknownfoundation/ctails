import assert from "node:assert/strict";
import { act } from "../../../fixtures/cloudforest/last-card-table-fixture.mjs";
import { keeperFor } from "../../../fixtures/cloudforest/game-last-card-fixture.mjs";

const checkIdEngineListLegalActionsTableFilter = async ({
	engine,
	table,
	phase,
	stepState,
}) => {
	for (const { id } of engine
		.listLegalActions(table)
		.filter((action) => action.type === "play")) {
		if (phase === "judged" && table.cardPlaces[id].kind !== "joker") continue;
		const opened = act({
			engine,
			table,
			type: "play",
			fields: { id },
		}).table;
		const shown = act({ engine, table: opened, type: "show" }).table;
		const saves =
			phase === "shown"
				? [shown]
				: ["right", "wrong"].map(
						(outcome) =>
							act({
								engine,
								table: shown,
								type: "mark",
								fields: { outcome },
							}).table,
					);
		for (const save of saves) {
			const restored = await keeperFor(save, engine).loadPlayCheckpoint();
			assert.equal(
				restored.table?.phase,
				phase,
				`seed ${stepState.seed}, ${id}`,
			);
			assert.equal(restored.table.lastCard.followSuit, null);
			assert.deepEqual(restored.table.question, save.question);
			assert.deepEqual(restored.table.zones.pile, [id]);
			assert.equal(engine.isCheckpointValid(save), true);
			stepState.restoredCount++;
			const resumed = act({
				engine,
				table: restored.table,
				type: "resume",
			}).table;
			assert.deepEqual(
				engine.listLegalActions(resumed),
				engine.listLegalActions(save),
			);
		}
	}
};

export { checkIdEngineListLegalActionsTableFilter };
