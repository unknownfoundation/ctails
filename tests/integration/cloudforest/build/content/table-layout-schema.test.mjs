// The same settings accepted by the build with one invalid field at a time.
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	readLayoutFixture,
	readLayoutSource,
} from "../../../../fixtures/cloudforest/table-layout-settings-fixture.mjs";

it("accepts the composition and refuses a zero design width, an empty proof and retired Ladder settings", () => {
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

it("refuses settings for retired layout choices", () => {
	const table = readLayoutSource("table.mjs");
	const flash = readLayoutSource("flash.mjs");
	for (const [file, layout, parent, key] of [
		["table.mjs", table, table, "fullStep"],
		["table.mjs", table, table.plate, "gapAbove"],
		["table.mjs", table, table.seats.ring, "sideBlock"],
		["table.mjs", table, table.centre, "place"],
		["flash.mjs", flash, flash.board.large, "sidePlateClearance"],
	]) {
		const before = parent[key];
		parent[key] = before ?? 1;
		assert.throws(
			() => readLayoutFixture({ changed: { [file]: layout } }),
			new RegExp(key),
		);
		delete parent[key];
	}
});
