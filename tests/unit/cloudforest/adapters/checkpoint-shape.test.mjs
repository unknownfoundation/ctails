// A checkpoint is accepted under its owning key only with its current shape.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCheckpointForKey } from "../../../../src/cloudforest/adapters/checkpoint-shape.mjs";
import { flashGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { startBoardGame } from "../../../fixtures/cloudforest/board-game-position.mjs";

it("accepts a checkpoint only at its matching current key", () => {
	const flash = {
		...startBoardGame(flashGame).table,
		tableId: "x",
		revision: 1,
		savedAt: 0,
	};
	assert.equal(
		isCheckpointForKey(flash, "cloudforest.table-checkpoint.flash"),
		true,
	);
	assert.equal(
		isCheckpointForKey(flash, "cloudforest.table-checkpoint.ladder"),
		false,
	);
});

describe("Browser stores at a Forest table", () => {
	it("accepts a current Flash snapshot with a one-character table ID", () => {
		const table = {
			...startBoardGame(flashGame, { seats: 2 }).table,
			tableId: "x",
			savedAt: 0,
		};
		assert.equal(
			isCheckpointForKey(table, "cloudforest.table-checkpoint.flash"),
			true,
		);
		assert.equal(
			isCheckpointForKey(
				{ ...table, tableId: "" },
				"cloudforest.table-checkpoint.flash",
			),
			false,
		);
	});
});

const ANSWER_INTERVAL_MS = 60000;

const NUMERIC_TEXT_FIELD = 4;

const FRACTIONAL_REVISION = 0.5;

it("admits only the current snapshot under its owning key with a valid identity and shape", () => {
	const snapshot = {
		...startBoardGame(flashGame).table,
		tableId: "a",
		answerMs: ANSWER_INTERVAL_MS,
		savedAt: 0,
	};
	const key = "cloudforest.table-checkpoint.flash";
	assert.equal(isCheckpointForKey(snapshot, key), true);
	assert.equal(
		isCheckpointForKey(snapshot, "cloudforest.table-checkpoint.ladder"),
		false,
	);
	for (const [field, value] of [
		["tableId", ""],
		["tableId", NUMERIC_TEXT_FIELD],
		["revision", -1],
		["revision", FRACTIONAL_REVISION],
		["phase", NUMERIC_TEXT_FIELD],
		["seats", {}],
		["areas", {}],
		["answerMs", "60000"],
	])
		assert.equal(
			isCheckpointForKey({ ...snapshot, [field]: value }, key),
			false,
			field,
		);
});
