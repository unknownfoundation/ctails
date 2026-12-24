// accepts a checkpoint only at its matching current key.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import registry from "../../../../src/shared/config/storage-keys.mjs";
import { buildCheckpointStore } from "../../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { buildAnswerHistory as buildForestHistory } from "../../../../src/cloudforest/adapters/answer-history.mjs";
import { buildAnswerHistory as buildBalloonHistory } from "../../../../src/cloudballoon/adapters/answer-history.mjs";
import {
	makeSeats,
	storeFixture,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	isCheckpointForKey,
	listCheckpointKeys,
} from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";

const TEXT_PATTERN = /\.v\d+(?:\.|$)/;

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
	assert.deepEqual(listCheckpointKeys(), [
		"cloudforest.table-checkpoint.last-card",
		"cloudforest.table-checkpoint.ladder",
		"cloudforest.table-checkpoint.collect",
		"cloudforest.table-checkpoint.flash",
	]);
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
			isCheckpointForKey(table, "cloudforest.table-checkpoint.flash"),
			true,
		);
		assert.equal(
			isCheckpointForKey(
				{ ...table, v: 8 },
				"cloudforest.table-checkpoint.flash",
			),
			false,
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

const pointer = "cloudforest.current-table-key";
const checkpoint = "cloudforest.table-checkpoint.ladder";
const oldCheckpoint = "cloudforest.table-checkpoint.v18.ladder";
const settings = "cloudforest.settings";
const dayMs = 24 * 60 * 60 * 1000;
const firstMove = 100 * dayMs;
const table = {
	v: 18,
	game: "ladder",
	tableId: "table",
	revision: 0,
	phase: "pick",
	seats: [],
	areas: ["one"],
	answerMs: 120000,
	covers: [],
	visible: true,
	runningSince: null,
};
const openCheckpoint = (store, readClock = () => firstMove) =>
	buildCheckpointStore({
		store,
		readClock,
		exclusive: (act) => act(),
		isCheckpointValid: () => true,
	});
const forest = (store) =>
	buildForestHistory({ store, areas: { one: ["a"], two: ["b"] } });
const balloon = (store) =>
	buildBalloonHistory({
		store,
		areas: { one: ["a"], two: ["b"] },
		fingerprint: "current",
	});

it("the current registry and checkpoint keys bear no format version", () => {
	assert.deepEqual(
		listCheckpointKeys(),
		["last-card", "ladder", "collect", "flash"].map(
			(game) => `cloudforest.table-checkpoint.${game}`,
		),
	);
	assert.ok(registry.keys.some(({ key }) => key === settings));
	assert.ok(registry.keys.every(({ key }) => !TEXT_PATTERN.test(key)));
});

it("the first visit drops all retired checkpoints and keeps the base answer records byte for byte", () => {
	const store = storeFixture();
	const keys = [
		...new Set([
			oldCheckpoint,
			...["last-card", "collect", "flash"].map(
				(game) => `cloudforest.table-checkpoint.v18.${game}`,
			),
			...registry.keys
				.filter(({ manager }) => manager === "Forest saved-game")
				.flatMap(({ retired }) => retired ?? []),
		]),
	];
	const answerRecords = {
		"cloudforest.answered.one": JSON.stringify({ v: 1, ids: ["a"] }),
		"cloudballoon.answered.one": JSON.stringify({
			v: 2,
			fingerprint: "current",
			ids: ["a"],
		}),
	};
	for (const [key, record] of Object.entries(answerRecords))
		store.setItem(key, record);
	for (const key of keys) store.setItem(key, JSON.stringify(table));
	store.setItem(pointer, oldCheckpoint);
	assert.deepEqual(openCheckpoint(store).loadPlayCheckpoint(), {
		table: null,
		events: [],
	});
	for (const key of [...keys, pointer])
		assert.equal(store.getItem(key), null, key);
	assert.deepEqual(forest(store).buildAnsweredIds("one"), ["a"]);
	assert.deepEqual(balloon(store).readAnsweredIds("one"), ["a"]);
	for (const [key, record] of Object.entries(answerRecords))
		assert.equal(store.getItem(key), record);
	openCheckpoint(store).saveCheckpointTransition(null, { table, events: [] });
	assert.equal(
		openCheckpoint(store).loadPlayCheckpoint().table?.tableId,
		table.tableId,
	);
	assert.equal(store.getItem(pointer), checkpoint);
});
