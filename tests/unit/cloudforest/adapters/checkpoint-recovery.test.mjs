// Reopen a position after competing edits and remove incompatible positions.

import assert from "node:assert/strict";
import { it } from "node:test";
import { CURRENT_GAME_KEY } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame as lastCard,
} from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";
import { startBoardGame } from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

import {
	buildPageNavigationProbe,
	installBrowserGlobals,
} from "../../../support/shared/install-browser-globals.mjs";

it("invalid or earlier checkpoints open a fresh table without navigation", (test) => {
	const { location, requests: navigation } = buildPageNavigationProbe();
	installBrowserGlobals(test, { location });
	const position = startBoardGame(ladder, { count: 5, way: "pick" });
	const checkpoint = { ...position.table, runningSince: null, savedAt: 0 };
	for (const [raw, accepted] of [
		["[]", false],
		[JSON.stringify({ ...checkpoint, areas: undefined }), false],
		[JSON.stringify(checkpoint), true],
	]) {
		const store = storeFixture(),
			lost = [];
		const key = storeSnapshot(store, raw, "ladder");
		store.setItem("sound", "off");
		const keeper = buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
			lost: (game) => lost.push(game),
		});
		const result = keeper.loadPlayCheckpoint(position.engine.isCheckpointValid);
		if (accepted) {
			assert.equal(result.table.game, "ladder");
			assert.equal(result.table.tableId, checkpoint.tableId);
			assert.deepEqual(lost, []);
			assert.equal(store.getItem(key), raw);
		} else {
			assert.equal(result.table, null, raw);
			assert.deepEqual(lost, ["ladder"], raw);
			assert.equal(store.getItem(key), null);
			assert.equal(store.getItem(CURRENT_GAME_KEY), null);
			assert.equal(
				keeper.loadPlayCheckpoint(position.engine.isCheckpointValid).table,
				null,
			);
			assert.deepEqual(lost, ["ladder"]);
		}
		assert.equal(store.getItem("sound"), "off");
		assert.deepEqual(navigation, []);
	}
});

it("a stale table loses its running answer deadline while keeping the time left", async () => {
	const position = startBoardGame(ladder, { count: 5, way: "pick" });
	position.act("play");
	position.act("pick", { choice: "answer" }, 1000);
	const expected = position.table;
	assert.ok(expected.answerDeadline > 0);
	const raw = storeFixture();
	storeSnapshot(raw, { ...expected, revision: expected.revision + 1 });
	const stale = await buildCheckpointStore({
		store: raw,
		exclusive: (operation) => operation(),
		validate: (table) => table.phase === "pick",
	}).saveCheckpointTransition(expected, {
		table: expected,
		events: [],
	});

	assert.equal(stale.events[0].type, "newerTableFound");
	assert.deepEqual(stale.table.covers, ["pause"]);
	assert.equal(stale.table.runningSince, null);
	assert.equal(stale.table.answerLeftMs, expected.answerLeftMs);
	assert.equal(Object.hasOwn(stale.table, "answerDeadline"), false);
});

for (const [game, label, damage] of [
	[
		lastCard,
		"direction as text",
		(table) => {
			table.lastCard.direction = "1";
		},
	],
	[
		collect,
		"missing aims",
		(table) => {
			table.collect.aims = null;
		},
	],
	[
		flash,
		"missing bindings",
		(table) => {
			table.flash.slots = null;
		},
	],
]) {
	it(`${game.id} refuses a checkpoint with ${label} before loading its game`, () => {
		const position = startBoardGame(game, { seats: 2 });
		const store = storeFixture();
		const notices = [];
		const table = structuredClone(position.table);
		damage(table);
		const key = storeSnapshot(store, table);
		const keeper = buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
			lost: (gameId) => notices.push(gameId),
		});
		assert.equal(keeper.readCurrentCheckpoint(), null);
		assert.equal(store.getItem(key), null);
		assert.equal(store.getItem(CURRENT_GAME_KEY), null);
		assert.deepEqual(notices, [game.id]);
	});
}

it("reads the current checkpoint, starts and accepts the opening under one lock", () => {
	const base = lastCardTable().table;
	const store = storeFixture();
	const receipts = [];
	let locked = false;
	const readItem = store.getItem;
	store.getItem = (key) => {
		if (key === CURRENT_GAME_KEY) receipts.push(["read", locked]);
		return readItem(key);
	};
	const keeper = buildCheckpointStore({
		store,
		exclusive: (operation) => {
			locked = true;
			try {
				return operation();
			} finally {
				locked = false;
			}
		},
	});
	const result = keeper.saveOpeningCheckpoint({
		start: () => {
			receipts.push(["start", locked]);
			return { table: base, events: [] };
		},
		accepted: (table) => {
			receipts.push(["accepted", locked]);
			assert.equal(table, base);
			assert.equal(
				JSON.parse(readItem(readItem(CURRENT_GAME_KEY))).tableId,
				base.tableId,
			);
		},
	});
	assert.equal(result.table, base);
	assert.deepEqual(receipts, [
		["read", true],
		["start", true],
		["accepted", true],
	]);
	assert.equal(
		store.writes.filter((key) => key === CURRENT_GAME_KEY).length,
		1,
	);
});
