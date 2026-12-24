// The browser stores of a Forest table when another tab starts a game or a replacement write is interrupted.
import { probePauseCover } from "../../../fixtures/cloudforest/pause-cover-probe.mjs";

import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { showTabsNotice } from "../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import { isTableLost } from "../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import {
	applyPlayingPosition,
	bindTablePainting,
} from "../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import {
	act,
	active,
	answerKey,
	BOARD_SIZE,
	current,
	draft,
	engine,
	finish,
	flashKey,
	ids,
	ladderDraft,
	ladderEngine,
	ladderKey,
	newKeeper,
	settingsKey,
	startInputs,
	visit,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";
import {
	assertStoredCheckpoint,
	buildCheckpointStore,
	parseCheckpointTable,
	storedSnapshot,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

readPageInputs();

const lastCardKey = "cloudforest.table-checkpoint.last-card";

const MAXIMUM_CHECKPOINT_BYTES_PER_CARD = 1800;

const paintConflict = async (test, { table, events }) => {
	const { page, notices } = await probePauseCover(test, {
		gameId: "last-card",
	});
	globalThis.window.clearInterval = () => undefined;
	bindTablePainting({ applyPlayWake: () => undefined, showTabsNotice });
	await applyPlayingPosition(table, events);
	const surface = page.getElementById("table"),
		cover = page.getElementById("cover");
	assert.equal(isTableLost, true);
	assert.equal(notices.words.dataset.label, "notice.tabs");
	return {
		noticeHidden: !notices.plate.matches(":popover-open"),
		covers: [
			{
				on: cover.hasAttribute("data-window-open"),
				reason: surface.dataset.cover,
			},
		],
	};
};

it("the longest seeded board holds one position, one settings record and unique bounded history", async () => {
	const { store, play } = await active();
	const reserved = play.table.zones.laid.length;
	assert.ok(reserved > 0 && reserved <= BOARD_SIZE);
	await finish(play, () => {
		const snapshot = storedSnapshot(store);
		const keys = Array.from({ length: store.length }, (_, index) =>
			store.key(index),
		);
		assert.equal(
			keys.filter((key) => key.startsWith("cloudforest.table-checkpoint."))
				.length,
			snapshot ? 1 : 0,
		);
		assert.equal(keys.filter((key) => key === settingsKey).length, 1);
		const answered = JSON.parse(store.getItem(answerKey)).ids;
		assert.equal(new Set(answered).size, answered.length);
		assert.ok(answered.length <= ids.length);
		if (snapshot) {
			assert.equal(snapshot.zones.laid.length, reserved);
			assert.ok(snapshot.results.length <= BOARD_SIZE);
			assert.ok(
				store.getItem(store.getItem(current)).length <
					ids.length * MAXIMUM_CHECKPOINT_BYTES_PER_CARD,
			);
		}
	});
	assert.equal(play.table.completedTurns, BOARD_SIZE);
	const { names, ...choices } = draft;
	assert.deepEqual(JSON.parse(store.getItem(settingsKey)).table, choices);
});

it("removes malformed values and starts without a position", () => {
	const valid = engine.start(draft, startInputs).table;
	for (const value of [
		"7",
		"[]",
		"null",
		"{",
		JSON.stringify({ ...valid, phase: undefined }),
		JSON.stringify({ ...valid, game: "unknown" }),
	]) {
		const { store, keeper } = visit();
		storeSnapshot(store, value, "flash");
		assert.equal(keeper.loadPlayCheckpoint().table, null);
		assert.equal(store.getItem(flashKey), null);
		assert.equal(store.getItem(current), null);
	}
});

it("another tab can Start and a stale move cannot publish a mixed table", async () => {
	const first = await active();
	const second = visit(first.store, engine, "other-tab");
	const old = first.play.table;
	await second.play.start(draft);
	await act(first.play, "choose");
	const { table } = visit(first.store).keeper.loadPlayCheckpoint();
	assert.deepEqual(table, {
		...second.play.table,
		runningSince: null,
		covers: ["pause"],
	});
	assert.equal(first.play.table.tableId, old.tableId);
	assert.deepEqual(first.play.table.covers, ["pause"]);
});

it("a queued stale Last Card move pauses visibly and publishes no second checkpoint", async (test) => {
	const firstPosition = {
		...lastCardTable().table,
		tableId: "shared-last-card",
		runningSince: null,
	};
	const store = storeFixture();
	storeSnapshot(store, firstPosition);
	const writeCount = store.writes.length;
	let releaseFirst;
	const held = new Promise((resolve) => {
		releaseFirst = resolve;
	});
	let pending = Promise.resolve();
	const lock = (operation) => {
		pending = pending.then(operation);
		return pending;
	};
	const first = buildCheckpointStore({
		store,
		exclusive: (operation) =>
			lock(async () => {
				await held;
				return operation();
			}),
	});
	const second = buildCheckpointStore({ store, exclusive: lock });
	const ACCEPTED_ACTIVE_MS = 100;
	const QUEUED_ACTIVE_MS = 200;
	const acceptedPosition = {
		...firstPosition,
		revision: 1,
		activeMs: ACCEPTED_ACTIVE_MS,
	};
	const accepted = first.saveCheckpointTransition(firstPosition, {
		table: acceptedPosition,
		events: [],
	});
	const queued = second.saveCheckpointTransition(firstPosition, {
		table: { ...acceptedPosition, activeMs: QUEUED_ACTIVE_MS },
		events: [],
	});
	const writesWhileHeld = store.writes.slice(writeCount);
	releaseFirst();

	assert.deepEqual(await accepted, { table: acceptedPosition, events: [] });
	const stale = await queued;
	assert.deepEqual(writesWhileHeld, []);
	assert.deepEqual(stale, {
		table: { ...firstPosition, covers: ["pause"] },
		events: [{ type: "newerTableFound" }],
	});
	assert.equal(store.getItem(current), lastCardKey);
	assertStoredCheckpoint(store, lastCardKey, acceptedPosition);
	assert.deepEqual(store.writes.slice(writeCount), [lastCardKey]);
	assert.deepEqual(await paintConflict(test, stale), {
		noticeHidden: false,
		covers: [{ on: true, reason: "paused" }],
	});
});

it("End in an older tab reports the newer table and leaves its snapshot and history intact", async (test) => {
	const first = await active();
	await act(first.play, "pause");
	const second = visit(first.store, ladderEngine, "newer-ladder");
	await second.play.start(ladderDraft);
	await act(second.play, "pause");
	const snapshot = first.store.getItem(ladderKey);
	const writes = first.store.writes.length;

	const stale = await act(first.play, "abandon");

	assert.equal(first.store.getItem(current), ladderKey);
	assert.equal(first.store.getItem(ladderKey), snapshot);
	assert.equal(first.store.getItem(flashKey), null);
	const reloaded = visit(first.store, ladderEngine);
	await reloaded.play.applyPlayCheckpoint();
	assert.equal(reloaded.play.table.tableId, "newer-ladder");
	assert.equal(reloaded.play.table.revision, 1);
	assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [ids[0]]);
	assert.deepEqual(first.store.writes.slice(writes), []);
	assert.deepEqual(stale.events, [{ type: "newerTableFound" }]);
	assert.deepEqual(first.play.table.covers, ["pause"]);
	assert.deepEqual(await paintConflict(test, stale), {
		noticeHidden: false,
		covers: [{ on: true, reason: "paused" }],
	});
});

it("either refused replacement write leaves the old game readable on reload", () => {
	for (const refused of [current, flashKey]) {
		const store = storeFixture();
		const original = ladderEngine.start(ladderDraft, startInputs).table;
		storeSnapshot(store, original);
		const write = store.setItem.bind(store);
		store.setItem = (key, value) => {
			if (key === refused) throw Error("write denied");
			write(key, value);
		};
		const next = newKeeper(store).saveOpeningCheckpoint({
			start: () =>
				engine.start(draft, {
					...startInputs,
					tableId: "replacement",
				}),
		});
		assert.equal(next.table?.tableId, "replacement");
		assert.equal(
			newKeeper(store, () => true).loadPlayCheckpoint().table.tableId,
			original.tableId,
		);
	}
});

it("a refused replacement pointer leaves the complete old save and a removable orphan", async () => {
	const first = visit(storeFixture(), ladderEngine, "original-ladder");
	await first.play.start(ladderDraft);
	await act(first.play, "play");
	const original = first.store.getItem(ladderKey);
	const write = first.store.setItem;
	first.store.setItem = (key, value) => {
		if (key === current) throw new Error("pointer publication denied");
		write(key, value);
	};
	const second = visit(first.store, engine, "orphan-flash");

	await second.play.start(draft);
	assert.equal(first.store.getItem(current), ladderKey);
	assert.equal(first.store.getItem(ladderKey), original);
	assertStoredCheckpoint(first.store, flashKey, second.play.table);
	const reloaded = visit(first.store, ladderEngine);
	await reloaded.play.applyPlayCheckpoint();
	assert.deepEqual(reloaded.play.table, {
		...parseCheckpointTable(original),
		covers: ["pause"],
	});
	assert.equal(reloaded.play.table.tableId, "original-ladder");
	assert.equal(reloaded.play.table.revision, 1);
	assert.equal(first.store.getItem(current), ladderKey);
	assert.equal(first.store.getItem(ladderKey), original);
	assert.equal(first.store.getItem(flashKey), null);
});

it("a published replacement beats its predecessor even when cleanup is interrupted", async () => {
	const first = visit(storeFixture(), ladderEngine, "previous-ladder");
	await first.play.start(ladderDraft);
	const original = first.store.getItem(ladderKey);
	const remove = first.store.removeItem;
	first.store.removeItem = (key) => {
		if (key === ladderKey) throw new Error("predecessor cleanup interrupted");
		remove(key);
	};
	const second = visit(first.store, engine, "published-flash");

	await second.play.start(draft);

	assert.equal(first.store.getItem(current), flashKey);
	assert.equal(first.store.getItem(ladderKey), original);
	const replacement = { ...second.play.table, runningSince: null };
	assert.deepEqual(storedSnapshot(first.store), replacement);
	first.store.removeItem = remove;
	const reloaded = visit(first.store);
	await reloaded.play.applyPlayCheckpoint();
	assert.deepEqual(reloaded.play.table, {
		...replacement,
		covers: ["pause"],
	});
	assert.equal(reloaded.play.table.tableId, "published-flash");
	assert.equal(first.store.getItem(ladderKey), null);
	assert.equal(first.store.getItem(current), flashKey);
	assert.deepEqual(storedSnapshot(first.store), replacement);
});
