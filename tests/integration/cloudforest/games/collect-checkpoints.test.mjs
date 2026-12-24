import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	savedCollect,
	savedEngine,
} from "../../../fixtures/cloudforest/saved-collect-position.mjs";

const SAVED_PACK_SIZE = 28;
const RESUME_AT_MS = 101;

it("resumes and plays a Collect save dealt with extra spares", async () => {
	const saved = savedCollect();
	const store = storeFixture(),
		engine = savedEngine();
	storeSnapshot(store, saved);
	const keeper = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		fingerprint: saved.fingerprint,
	});
	const { table } = await keeper.loadPlayCheckpoint(engine.isCheckpointValid);
	assert.ok(table, "the keeper restores the pre-change save");
	assert.equal(Object.keys(table.cardPlaces).length, SAVED_PACK_SIZE);
	assert.deepEqual(table.zones, saved.zones);
	const press = (currentTable, type) => {
		const action = engine
			.listLegalActions(currentTable)
			.find((requestedAction) => requestedAction.type === type);
		assert.ok(action, type);
		return engine.applyTableAction(currentTable, {
			...action,
			tableId: currentTable.tableId,
			revision: currentTable.revision,
			now: RESUME_AT_MS,
		});
	};
	const resumed = press(table, "resume");
	const played = press(resumed.table, "play");
	assert.equal(played.table.phase, "question");
	assert.ok(played.events.some(({ type }) => type === "questionOpened"));
	const committed = await keeper.saveCheckpointTransition(table, played);
	assert.equal(
		(await keeper.loadPlayCheckpoint(engine.isCheckpointValid)).table.revision,
		committed.table.revision,
	);
});
