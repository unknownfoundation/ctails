// The same settings accepted by the build with one invalid field at a time.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readLayoutFixture,
	readLayoutSource,
} from "../../../../fixtures/cloudforest/table-layout-settings-fixture.mjs";

it("accepts the composition and refuses a zero design width, a retired proof-box setting and retired Ladder settings", () => {
	assert.deepEqual(readLayoutFixture().games.ladder, {
		middle: "heap",
		hasPlateBar: true,
	});
	for (const [file, change, key] of [
		[
			"table.mjs",
			(c) => {
				const assignedValue = 0;
				c.designWidth = assignedValue;
				return assignedValue;
			},
			"designWidth",
		],
		[
			"table.mjs",
			(c) => {
				const assignedValue = [];
				c.proofBoxes = assignedValue;
				return assignedValue;
			},
			"proofBoxes",
		],
		[
			"table.mjs",
			(layout) => {
				layout.seats.ring.sideBlock = 1;
			},
			"sideBlock",
		],
		[
			"ladder.mjs",
			(c) => {
				const assignedValue = 0;
				c.turnStep = assignedValue;
				return assignedValue;
			},
			"turnStep",
		],
		[
			"ladder.mjs",
			(c) => {
				const assignedValue = {};
				c.board = assignedValue;
				return assignedValue;
			},
			"board",
		],
	]) {
		const broken = readLayoutSource(file);
		change(broken);
		assert.throws(
			() => readLayoutFixture({ changed: { [file]: broken } }),
			new RegExp(key),
		);
	}
});
