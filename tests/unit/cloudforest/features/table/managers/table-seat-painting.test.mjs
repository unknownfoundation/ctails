import assert from "node:assert/strict";
import { it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { tableSceneFor } from "../../../../../support/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../support/cloudforest/sheet-table.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-seat-painting.mjs";

it("the first rung of a ladder starting at one leaves the progress bar empty", () => {
	const meter = {},
		label = {};
	const bar = {
		querySelector: (key) => (key === "progress" ? meter : label),
	};
	const paint = runForestModules(
		["features/table/managers/table-seat-painting.mjs"],
		"paintRungBar",
		{},
		{ skipInitializers: ["features/table/managers/table-seat-painting.mjs"] },
	);
	const table = structuredClone(game("ladder", 2, 5).table);
	table.rules.game.base = 1;
	for (const seat of table.seats) table.ladder.rungs[seat.id] = 1;
	const actor = table.turnSeat;
	for (const [rung, expected] of [
		[1, 0],
		[4, 3],
	]) {
		table.ladder.rungs[actor] = rung;
		paint(bar, tableSceneFor(table).plates[actor], table.height);
		assert.equal(meter.value, expected);
		assert.equal(meter.max, 5);
	}
});
