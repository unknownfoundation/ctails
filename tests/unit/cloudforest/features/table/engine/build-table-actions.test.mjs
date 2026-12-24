import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

it("the action list admits a clock press with the current revision", () => {
	const { engine, table } = game({ id: "ladder", seats: 1, length: 5 });
	assert.ok(
		engine
			.listLegalActions(table)
			.some((requestedAction) => requestedAction.type === "clock"),
	);
	const action = {
		type: "clock",
		tableId: table.tableId,
		revision: table.revision,
		now: 1,
	};
	const accepted = engine.applyTableAction(table, action);
	assert.equal(accepted.table.activeMs, 1);
	assert.equal(table.activeMs, 0);
	const stale = engine.applyTableAction(table, {
		...action,
		revision: table.revision + 1,
	});
	assert.equal(stale.table, table);
	assert.deepEqual(stale.events, []);
});
