import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";

it("an accepted opening records the supplied identity, seed and clock", () => {
	const opened = game("ladder", 2, 5);
	assert.equal(opened.table.tableId, "sheet");
	assert.equal(opened.table.seed, 17);
	assert.equal(opened.table.runningSince, 0);
	assert.equal(opened.table.height, 5);
	assert.equal(opened.table.seats.length, 2);
	assert.equal(opened.events[0].type, "started");
	assert.equal(opened.events[0].tableId, "sheet");
});
