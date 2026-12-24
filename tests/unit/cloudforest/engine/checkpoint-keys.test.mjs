// accepts a checkpoint only at its matching current key.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { makeSeats } from "../../../support/cloudforest/fixtures.mjs";
import {
	isSnapshot,
	listSnapshotKeys,
} from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";

it("accepts a checkpoint only at its matching current key", () => {
	const flash = {
		game: "flash",
		v: 18,
		tableId: "x",
		revision: 1,
		phase: "choose",
		seats: [],
		areas: [],
		answerMs: 120000,
	};
	assert.deepEqual(listSnapshotKeys(), [
		"cloudforest.table-checkpoint.v18.last-card",
		"cloudforest.table-checkpoint.v18.ladder",
		"cloudforest.table-checkpoint.v18.collect",
		"cloudforest.table-checkpoint.v18.flash",
	]);
	assert.equal(
		isSnapshot(flash, "cloudforest.table-checkpoint.v18.flash"),
		true,
	);
	assert.equal(
		isSnapshot(flash, "cloudforest.table-checkpoint.v18.ladder"),
		false,
	);
});

describe("Browser stores at a Forest table", () => {
	it("F06 accepts a current Flash snapshot with a one-character table ID", () => {
		const table = {
			game: "flash",
			v: 18,
			tableId: "x",
			revision: 0,
			phase: "choose",
			seats: makeSeats(2),
			areas: ["one"],
			answerMs: 120000,
		};
		assert.equal(
			isSnapshot(table, "cloudforest.table-checkpoint.v18.flash"),
			true,
		);
		assert.equal(
			isSnapshot({ ...table, v: 8 }, "cloudforest.table-checkpoint.v18.flash"),
			false,
		);
		assert.equal(
			isSnapshot(
				{ ...table, tableId: "" },
				"cloudforest.table-checkpoint.v18.flash",
			),
			false,
		);
	});
});
