// accepts a checkpoint only at its matching current key.
import assert from "node:assert/strict";
import { it } from "node:test";
import { answerHistoryOf as buildBalloonHistory } from "../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	ANSWER_HISTORY_VERSION,
	buildAnswerHistory as buildForestHistory,
} from "../../../../src/cloudforest/adapters/answer-history.mjs";
import { listCheckpointKeys } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { buildCheckpointStore } from "../../../../src/cloudforest/adapters/checkpoint-store.mjs";
import {
	buildTableSettings,
	SETTINGS_VERSION,
} from "../../../../src/cloudforest/adapters/table-settings.mjs";
import { ladderGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_VERSION } from "../../../../src/cloudforest/engine/checkpoint-version.mjs";
import registry from "../../../../src/shared/config/storage-keys.mjs";
import { startBoardGame } from "../../../fixtures/cloudforest/board-game-position.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore as buildFixtureCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

const TEXT_PATTERN = /\.v\d+(?:\.|$)/;

const pointer = "cloudforest.current-table-key";

const checkpoint = "cloudforest.table-checkpoint.ladder";

const settings = "cloudforest.settings";

const dayMs = 24 * 60 * 60 * 1000;

const firstMove = 100 * dayMs;

const table = {
	...startBoardGame(ladderGame, { count: 5 }).table,
	tableId: "table",
	runningSince: null,
};

const openCheckpoint = (store, readClock = () => firstMove) =>
	buildCheckpointStore({
		store,
		readClock,
		origin: { navigator: { locks: { request: (_name, act) => act() } } },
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

it("Forest saved games, answer history and table settings write the formats declared in the storage registry", async () => {
	const savedGameKeys = ["last-card", "ladder", "collect", "flash"].map(
		(game) => `cloudforest.table-checkpoint.${game}`,
	);
	for (const [key, version, expected] of [
		...savedGameKeys.map((savedKey) => [savedKey, CHECKPOINT_VERSION, 20]),
		["cloudforest.answered.<area>", ANSWER_HISTORY_VERSION, 1],
		[settings, SETTINGS_VERSION, 7],
	]) {
		const { format } = registry.keys.find((entry) => entry.key === key);
		const registered = await import(
			new URL(`../../../../${format.file}`, import.meta.url)
		);
		assert.equal(version, expected);
		assert.equal(registered[format.export], expected);
	}
	for (const game of ["last-card", "ladder", "collect", "flash"]) {
		const store = storeFixture();
		openCheckpoint(store).saveCheckpointTransition(null, {
			table: { ...table, game },
			events: [],
		});
		assert.equal(
			JSON.parse(store.getItem(`cloudforest.table-checkpoint.${game}`)).v,
			20,
		);
	}
	const store = storeFixture();
	forest(store).saveAnsweredId("one", "a");
	assert.deepEqual(JSON.parse(store.getItem("cloudforest.answered.one")), {
		v: 1,
		ids: ["a"],
	});
	buildTableSettings({
		store,
		maximumSeats: 4,
		maximumCharacters: 20,
	}).saveSeatNames(["Ada"]);
	assert.deepEqual(JSON.parse(store.getItem(settings)), {
		v: 7,
		names: ["Ada"],
		table: null,
	});
});

it("the first visit drops all retired checkpoints and keeps the base answer records byte for byte", () => {
	const store = storeFixture();
	const keys = registry.keys
		.filter(({ manager }) => manager === "Forest saved-game")
		.flatMap(({ retired }) => retired ?? []);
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
	const notices = [];
	const keeper = buildCheckpointStore({
		store,
		readClock: () => firstMove,
		origin: { navigator: { locks: { request: (_name, act) => act() } } },
		lost: (game) => notices.push(game),
	});
	assert.deepEqual(
		keeper.loadPlayCheckpoint(() => true),
		{
			table: null,
			events: [],
		},
	);
	assert.deepEqual(notices, []);
	for (const key of [...keys, pointer])
		assert.equal(store.getItem(key), null, key);
	assert.deepEqual(forest(store).buildAnsweredIds("one"), ["a"]);
	assert.deepEqual(balloon(store).readAnsweredIds("one"), ["a"]);
	for (const [key, record] of Object.entries(answerRecords))
		assert.equal(store.getItem(key), record);
	openCheckpoint(store).saveCheckpointTransition(null, { table, events: [] });
	assert.equal(
		openCheckpoint(store).loadPlayCheckpoint(() => true).table?.tableId,
		table.tableId,
	);
	assert.equal(store.getItem(pointer), checkpoint);
});

for (const pointed of [true, false]) {
	it(`a format-18 payload at a stable key is cleared ${pointed ? "with a lost-game notice" : "silently as an orphan"}`, () => {
		const { engine, table: savedTable } = lastCardTable();
		const store = storeFixture(),
			notices = [];
		const key = storeSnapshot(store, { ...savedTable, v: 18 });
		if (!pointed) store.removeItem("cloudforest.current-table-key");
		const keeper = buildFixtureCheckpointStore({
			store,
			origin: { navigator: { locks: { request: (_name, act) => act() } } },
			lost: (game) => notices.push(game),
		});
		assert.equal(
			keeper.loadPlayCheckpoint(engine.isCheckpointValid).table,
			null,
		);
		assert.equal(store.getItem(key), null);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);
		assert.deepEqual(notices, pointed ? ["last-card"] : []);
	});
}
