// observes both table and stump so a changing element can reflow the table.
import assert from "node:assert/strict";
import { it } from "node:test";
import { observeTableBox } from "../../../../../../src/cloudforest/features/table/adapters/table-box.mjs";

it("observes both table and stump so a changing element can reflow the table", () => {
	const table = {},
		stump = {};
	const targets = [];
	let callback;
	class Observer {
		constructor(receive) {
			callback = receive;
		}
		observe(target) {
			targets.push(target);
		}
	}
	const layout = () => undefined;
	assert.ok(
		observeTableBox(table, stump, layout, Observer) instanceof Observer,
	);
	assert.equal(callback, layout);
	assert.deepEqual(targets, [table, stump]);
});
