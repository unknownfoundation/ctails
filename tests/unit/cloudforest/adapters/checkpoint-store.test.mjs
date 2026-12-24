// Reopen a position after competing edits and remove incompatible positions.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CURRENT_GAME_KEY } from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import {
	moveLiveClock,
	startLiveTable,
} from "../../../fixtures/cloudforest/live-table-fixture.mjs";
import { tableSceneFor } from "../../../fixtures/cloudforest/scene-fixture.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

// The VM probe exercises this module with browser doubles.

const base = lastCardTable().table;

const fixture = (store) =>
	buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		validate: (table) => table.phase === base.phase,
	});

for (const [version, game] of [
	[15, "flash"],
	[17, "last-card"],
	[17, "ladder"],
	[17, "collect"],
]) {
	it(
		"clears the v" +
			version +
			" " +
			game +
			" snapshot and names its game for restart",
		() => {
			const store = storeFixture(),
				notices = [];
			const key = `cloudforest.game.v${version}.${game}`;
			store.setItem(key, JSON.stringify({ ...base, game, v: version }));
			store.setItem("cloudforest.current-table-key", key);
			const keeper = buildCheckpointStore({
				store,
				exclusive: (operation) => operation(),
				lost: (id) => notices.push(id),
			});
			assert.equal(keeper.loadPlayCheckpoint().table, null);
			assert.equal(store.getItem(key), null);
			assert.equal(store.getItem("cloudforest.current-table-key"), null);
			keeper.loadPlayCheckpoint();
			assert.deepEqual(notices, [game]);
		},
	);
}

it("restores presentation and running time from the paused state", () => {
	const store = storeFixture();
	const lost = [];
	storeSnapshot(store, {
		...base,
		covers: "leave",
		visible: "hidden",
		runningSince: "clock",
	});
	const keeper = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		lost: (game) => lost.push(game),
	});
	const { table } = keeper.loadPlayCheckpoint(() => true);
	assert.equal(table.visible, true);
	assert.deepEqual(table.covers, ["pause"]);
	assert.equal(table.runningSince, null);
	assert.equal(table.answerLeftMs, base.answerLeftMs);
	assert.deepEqual(lost, []);
});

it("propagates a failed game check without deleting the checkpoint", () => {
	const store = storeFixture();
	const lost = [];
	const key = storeSnapshot(store, base);
	const saved = store.getItem(key);
	const keeper = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		lost: (game) => lost.push(game),
	});
	assert.throws(
		() =>
			keeper.loadPlayCheckpoint(() => {
				throw new Error("Game check failed");
			}),
		{ message: "Game check failed" },
	);
	assert.equal(store.getItem(key), saved);
	assert.equal(store.getItem(CURRENT_GAME_KEY), key);
	assert.deepEqual(lost, []);
});

it("keeps a newer checkpoint when the same game replaces a table", () => {
	const store = storeFixture();
	storeSnapshot(store, base);
	const keeper = fixture(store);
	const expected = keeper.readCurrentCheckpoint();
	const newer = { ...base, tableId: "newer", covers: ["pause"] };
	const key = storeSnapshot(store, newer);
	assert.deepEqual(keeper.loadPlayCheckpoint(undefined, expected), {
		table: null,
		events: [],
		changed: true,
	});
	assert.deepEqual(JSON.parse(store.getItem(key)), { ...newer, savedAt: 0 });
});

it("restores a current one-character table ID behind Pause", () => {
	const raw = storeFixture();
	storeSnapshot(raw, { ...base, tableId: "a" });
	const { table } = fixture(raw).loadPlayCheckpoint();
	assert.equal(table?.tableId, "a");
	assert.deepEqual(table.covers, ["pause"]);
});

it("restores the phase paused and serializes competing edits against the current head", async () => {
	const raw = storeFixture(),
		a = fixture(raw),
		b = fixture(raw);
	await a.saveCheckpointTransition(null, { table: base, events: [] });
	const next = { ...base, revision: 1 };
	const first = await a.saveCheckpointTransition(base, {
		table: next,
		events: [],
	});
	assert.equal(first.table.revision, 1);
	const stale = await b.saveCheckpointTransition(base, {
		table: next,
		events: [],
	});
	assert.equal(stale.events[0].type, "newerTableFound");
	assert.deepEqual(b.loadPlayCheckpoint().table.covers, ["pause"]);
	assert.equal(b.loadPlayCheckpoint().table.phase, base.phase);
	assert.equal(b.loadPlayCheckpoint().table.runningSince, null);
	await a.saveCheckpointTransition(next, {
		table: { ...next, revision: 2 },
		events: [{ type: "abandoned" }],
	});
	assert.equal(
		(await b.saveCheckpointTransition(base, { table: next, events: [] }))
			.events[0].type,
		"newerTableFound",
	);
	assert.equal(raw.getItem("cloudforest.current-table-key"), null);
});

it("prunes only current game checkpoint keys", async () => {
	const raw = storeFixture(),
		saved = fixture(raw);
	const unrelated = [
		"cloudforest.game",
		"cloudforest.game.v7.ladder",
		"cloudforest.settings.v6",
	];
	for (const key of unrelated) raw.setItem(key, "another value");
	const stray = storeSnapshot(raw, "{}", "ladder");
	await saved.loadPlayCheckpoint();
	assert.equal(raw.getItem(stray), null);
	for (const key of unrelated) assert.equal(raw.getItem(key), "another value");
});

describe("The saved table at opening", () => {
	for (const [label, edit, outcome] of [
		["this build", () => undefined, "restored"],
		[
			"other Forest data",
			(t) => {
				t.fingerprint = "other";
			},
			"lost",
		],
		[
			"other format",
			(t) => {
				t.v--;
			},
			"lost",
		],
		[
			"missing rules record",
			(t) => {
				Reflect.deleteProperty(t, "rules");
			},
			"lost",
		],
		[
			"seat record with wrong field type",
			(t) => {
				t.seats[0].slots = "seat";
			},
			"lost",
		],
		[
			"wrong zone field type",
			(t) => {
				t.zones.deck = null;
			},
			"lost",
		],
		[
			"wrong answer-count field type",
			(t) => {
				t.answerCounts[t.turnSeat].rightAnswers = "zero";
			},
			"lost",
		],
		["corrupt head", (_, store, key) => store.setItem(key, "{"), "lost"],
		[
			"no pointer",
			(_, store) => store.removeItem("cloudforest.current-table-key"),
			"empty",
		],
		[
			"unavailable storage",
			(_, store) => {
				store.getItem = () => {
					throw Error("disabled");
				};
			},
			"unavailable",
		],
	])
		it(`${label} opens ${outcome}`, async () => {
			const store = storeFixture(),
				key = "cloudforest.table-checkpoint.last-card";
			const { engine, table } = lastCardTable();
			const fingerprint = table.fingerprint;
			let lost = 0,
				unavailable = 0;
			store.setItem("cloudforest.current-table-key", key);
			store.setItem(key, JSON.stringify({ ...table, savedAt: 0 }));
			edit(table, store, key);
			if (
				[
					"other Forest data",
					"other format",
					"missing rules record",
					"seat record with wrong field type",
					"wrong zone field type",
					"wrong answer-count field type",
				].includes(label)
			)
				store.setItem(key, JSON.stringify({ ...table, savedAt: 0 }));
			const keeper = buildCheckpointStore({
				store,
				exclusive: (fn) => fn(),
				fingerprint,
				lost: () => lost++,
				notice: () => unavailable++,
			});
			const head = keeper.readCurrentCheckpoint();
			assert.equal(
				head?.game ?? null,
				outcome === "restored" ? "last-card" : null,
			);
			const opened = await keeper.loadPlayCheckpoint(
				engine.isCheckpointValid,
				head,
			);
			assert.equal(Boolean(opened.table), outcome === "restored");
			assert.equal(lost, Number(outcome === "lost"));
			assert.equal(unavailable, Number(outcome === "unavailable"));
			if (outcome === "lost") {
				assert.equal(store.getItem(key), null);
				await keeper.loadPlayCheckpoint(engine.isCheckpointValid);
				assert.equal(lost, 1);
			}
		});
});

it("prunes a retired checkpoint without reading the old game", () => {
	const store = storeFixture();
	const notices = [];
	const keeper = buildCheckpointStore({
		store,
		exclusive: (act) => act(),
		lost: (game) => notices.push(game),
	});
	const oldPointer = "cloudforest.game.current";
	const retired = "cloudforest.game.v18.last-card";
	store.setItem(oldPointer, retired);
	store.setItem(retired, JSON.stringify(base));
	assert.equal(keeper.readCurrentCheckpoint(), null);
	assert.deepEqual(keeper.loadPlayCheckpoint(), {
		table: null,
		events: [],
	});
	assert.equal(store.getItem(oldPointer), null);
	assert.equal(store.getItem(retired), null);
	assert.deepEqual(notices, []);
});

{
	readPageInputs();

	const start = startLiveTable;

	const clockAction = moveLiveClock;

	const visit = (raw, isCheckpointValid) =>
		buildCheckpointStore({
			store: raw,
			exclusive: (operation) => operation(),
			validate: isCheckpointValid,
		});

	describe("Shared live table", () => {
		it("restores the covered question and continues at the same active time", () => {
			const position = start();
			position.act("choose");
			const { table, engine } = position;
			const covered = clockAction({
				engine,
				table,
				type: "pause",
				now: table.runningSince + 900,
			});
			const raw = storeFixture(),
				keeper = visit(raw, engine.isCheckpointValid);
			keeper.saveCheckpointTransition(null, { table: covered, events: [] });
			const restored = keeper.loadPlayCheckpoint().table;
			const resumed = clockAction({
				engine,
				table: restored,
				type: "resume",
				now: 5000000,
			});
			const direct = clockAction({
				engine,
				table,
				type: "clock",
				now: table.runningSince + 900,
			});
			for (const key of [
				"question",
				"answerCounts",
				"seatTimes",
				"activeMs",
				"answerLeftMs",
				"draws",
			]) {
				assert.deepEqual(resumed[key], direct[key], key);
			}
			assert.ok(tableSceneFor(restored).owlCover.key);
			assert.deepEqual(tableSceneFor(resumed).owl, tableSceneFor(direct).owl);
			assert.deepEqual(
				engine.listLegalActions(resumed),
				engine.listLegalActions(direct),
			);
			const shown = clockAction({
				engine,
				table: resumed,
				type: "show",
				now: 5000020,
				fields: {
					seat: table.turnSeat,
					id: table.question.id,
				},
			});
			const directShown = clockAction({
				engine,
				table: direct,
				type: "show",
				now: direct.runningSince + 20,
				fields: { seat: table.turnSeat, id: table.question.id },
			});
			assert.deepEqual(shown.question, directShown.question);
			assert.deepEqual(shown.seatTimes, directShown.seatTimes);
		});

		it("a pointer failure leaves the old snapshot durable and stale revision cannot replace it", () => {
			const raw = storeFixture(),
				first = visit(raw, () => true);
			const { table } = start(ladder);
			const original = lastCardTable().table;
			first.saveCheckpointTransition(null, { table: original, events: [] });
			const write = raw.setItem.bind(raw);
			let pointerWrites = 0;
			raw.setItem = (key, value) => {
				if (key === CURRENT_GAME_KEY) {
					pointerWrites++;
					throw Error("interrupted pointer write");
				}
				write(key, value);
			};
			first.saveCheckpointTransition(original, {
				table: { ...table, game: "ladder", tableId: "other" },
				events: [],
			});
			assert.equal(pointerWrites, 1);
			const reopened = visit(raw, () => true);
			assert.equal(
				reopened.loadPlayCheckpoint().table.tableId,
				original.tableId,
			);
			const newer = { ...original, revision: original.revision + 1 };
			reopened.saveCheckpointTransition(original, { table: newer, events: [] });
			const stale = visit(raw, () => true).saveCheckpointTransition(original, {
				table: { ...newer, seed: 99 },
				events: [],
			});
			assert.equal(stale.events[0].type, "newerTableFound");
			assert.deepEqual(stale.table.covers, ["pause"]);
			const otherGame = { ...newer, game: "ladder" };
			const wrongGame = visit(raw, () => true).saveCheckpointTransition(
				otherGame,
				{
					table: { ...otherGame, revision: otherGame.revision + 1 },
					events: [],
				},
			);
			assert.equal(wrongGame.events[0]?.type, "newerTableFound");
			assert.equal(reopened.loadPlayCheckpoint().table.seed, original.seed);
		});
	});
}

const dayMs = 24 * 60 * 60 * 1000;

const buildTimedStore = () => {
	const store = storeFixture();
	const notices = [];
	let now = 100 * dayMs;
	const visit = () =>
		buildCheckpointStore({
			store,
			readClock: () => now,
			lost: (game) => notices.push(game),
			exclusive: (act) => act(),
			validate: () => true,
		});
	visit().saveCheckpointTransition(null, { table: base, events: [] });
	return {
		store,
		visit,
		notices,
		advance: (days) => {
			now += days * dayMs;
		},
	};
};

it("a checkpoint is retained at 14 days and removed one minute later", () => {
	const { store, visit, advance, notices } = buildTimedStore();
	advance(13);
	assert.equal(visit().loadPlayCheckpoint().table?.tableId, base.tableId);
	advance(1);
	assert.equal(visit().loadPlayCheckpoint().table?.tableId, base.tableId);
	advance(1 / (24 * 60));
	assert.equal(visit().loadPlayCheckpoint().table, null);
	assert.equal(store.getItem(CURRENT_GAME_KEY), null);
	assert.equal(store.getItem("cloudforest.table-checkpoint.last-card"), null);
	assert.deepEqual(notices, []);
});

it("an accepted move renews the expiry while an unchanged transition does not", () => {
	const { visit, advance } = buildTimedStore();
	advance(13);
	const moved = { ...base, revision: 1 };
	visit().saveCheckpointTransition(base, { table: moved, events: [] });
	advance(13);
	assert.equal(visit().loadPlayCheckpoint().table?.revision, 1);
	visit().saveCheckpointTransition(moved, { table: moved, events: [] });
	advance(2);
	assert.equal(visit().loadPlayCheckpoint().table, null);
});
