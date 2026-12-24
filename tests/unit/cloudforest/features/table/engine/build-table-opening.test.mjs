import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

it("an accepted opening records the supplied identity, seed and clock", () => {
	const opened = game({ id: "ladder", seats: 2, length: 5 });
	assert.equal(opened.table.tableId, "sheet");
	assert.equal(opened.table.seed, 17);
	assert.equal(opened.table.runningSince, 0);
	assert.equal(opened.table.height, 5);
	assert.equal(opened.table.seats.length, 2);
	assert.equal(opened.events[0].type, "started");
	assert.equal(opened.events[0].tableId, "sheet");
});
