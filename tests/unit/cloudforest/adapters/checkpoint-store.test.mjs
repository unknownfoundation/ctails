// Reopen a position after competing edits and remove incompatible positions.

import { startLiveTable } from "../../../support/cloudforest/live-table-fixture.mjs";
import { moveLiveClock } from "../../../support/cloudforest/live-table-fixture.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { startBoardGame } from "../../../support/cloudforest/board-game-position.mjs";
import { lastCardTable } from "../../../support/cloudforest/sheet-table.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "../../../support/cloudforest/fixtures.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { tableSceneFor } from "../../../support/cloudforest/scene-fixture.mjs";
import { CURRENT_GAME_KEY } from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";

// The VM probe exercises this module with browser doubles.

const base = {
	tableId: "id",
	v: 18,
	revision: 0,
	game: "last-card",
	areas: ["one"],
	answerMs: 120000,
	activeMs: 0,
	runningSince: 100,
	covers: [],
	visible: true,
	phase: "pick",
	seats: [{ id: "a", slots: [0], animals: ["fox"] }],
};
const fixture = (store) =>
	buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		isCheckpointValid: (table) => table.phase === "pick",
	});

describe("saved game", () => {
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
				const key = "cloudforest.game.v" + version + "." + game;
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
	for (const game of ["last-card", "ladder"]) {
		it(
			"RM.12 opens empty when the only " + game + " snapshot is under v15",
			() => {
				const store = storeFixture();
				const oldKey = "cloudforest.game.v15." + game;
				store.setItem(oldKey, JSON.stringify({ ...base, game, v: 15 }));
				store.setItem("cloudforest.current-table-key", oldKey);
				assert.deepEqual(fixture(store).loadPlayCheckpoint(), {
					table: null,
					events: [],
				});
				const key = storeSnapshot(store, { ...base, game, v: 18 });
				assert.equal(key, "cloudforest.table-checkpoint." + game);
				assert.equal(fixture(store).loadPlayCheckpoint().table?.game, game);
			},
		);
	}

	for (const [covers, normalized] of [
		[["leave"], ["pause"]],
		[["leave", "pause"], ["pause"]],
		[
			["sleep", "leave"],
			["sleep", "pause"],
		],
		[
			["away", "leave"],
			["away", "pause"],
		],
		[["leave", "leave"], null],
		[["leave", "unknown"], null],
		["leave", null],
	]) {
		it(
			"reopens only a valid legacy cover list " + JSON.stringify(covers),
			() => {
				const position = startBoardGame(ladder, { count: 5, way: "pick" });
				position.act("play");
				position.act("pick", { choice: "answer" }, 91_000);
				const checkpoint = {
					...position.table,
					covers,
					visible: !covers.includes("away"),
					runningSince: null,
				};
				delete checkpoint.answerDeadline;
				const store = storeFixture(),
					lost = [];
				const key = storeSnapshot(store, checkpoint);
				const keeper = buildCheckpointStore({
					store,
					exclusive: (operation) => operation(),
					lost: (game) => lost.push(game),
				});
				const { table } = keeper.loadPlayCheckpoint((candidate) => {
					if (normalized) assert.deepEqual(candidate.covers, normalized);
					return (
						Array.isArray(candidate.covers) &&
						!candidate.covers.includes("leave") &&
						position.engine.isCheckpointValid(candidate)
					);
				}, keeper.readCurrentCheckpoint());

				if (normalized === null) {
					assert.equal(table, null);
					assert.deepEqual(lost, ["ladder"]);
					assert.equal(store.getItem(key), null);
					return;
				}
				assert.deepEqual(lost, []);
				assert.deepEqual(table, {
					...checkpoint,
					visible: true,
					covers: ["pause"],
				});
				assert.deepEqual(JSON.parse(store.getItem(key)), {
					...checkpoint,
					savedAt: 0,
				});
				assert.deepEqual(table.question.picks, ["answer"]);
				assert.equal(table.answerLeftMs, 29_000);
				assert.ok(table.signalsSent.length);
				const resumed = position.engine.applyTableAction(table, {
					type: "resume",
					now: 95_000,
					revision: table.revision,
					tableId: table.tableId,
				});
				assert.deepEqual(resumed.table.covers, []);
				assert.deepEqual(resumed.table.question.picks, ["answer"]);
			},
		);
	}

	it("keeps a newer checkpoint when the same game replaces a legacy table", () => {
		const store = storeFixture();
		storeSnapshot(store, { ...base, covers: ["leave"] });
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
	it("15 and 16 restores the phase paused and serializes competing edits against the current head", async () => {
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
		assert.equal(b.loadPlayCheckpoint().table.phase, "pick");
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
	it("FR.10 retires corrupt current saves silently", () => {
		const raw = storeFixture(),
			saved = fixture(raw);
		for (const text of ["{", "{}"]) {
			const key = storeSnapshot(raw, text, "last-card");
			assert.deepEqual(saved.loadPlayCheckpoint(), { table: null, events: [] });
			assert.equal(raw.getItem("cloudforest.current-table-key"), null);
			assert.equal(raw.getItem(key), null);
		}
	});
	it("FR.10 prunes only current game checkpoint keys", async () => {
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
		for (const key of unrelated)
			assert.equal(raw.getItem(key), "another value");
	});
});

describe("The saved table at opening", () => {
	for (const [label, edit, outcome] of [
		["this build", () => {}, "restored"],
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
		it(label + " opens " + outcome, async () => {
			const store = storeFixture(),
				key = "cloudforest.table-checkpoint.last-card";
			const { engine, table } = lastCardTable();
			const fingerprint = table.fingerprint;
			let lost = 0,
				unavailable = 0;
			store.setItem("cloudforest.current-table-key", key);
			store.setItem(key, JSON.stringify({ ...table, savedAt: 0 }));
			edit(table, store, key);
			if (["other Forest data", "other format"].includes(label))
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
	const oldPointer = "cloudforest.game.current";
	const retired = "cloudforest.game.v18.last-card";
	store.setItem(oldPointer, retired);
	store.setItem(retired, JSON.stringify(base));
	assert.equal(fixture(store).readCurrentCheckpoint(), null);
	assert.deepEqual(fixture(store).loadPlayCheckpoint(), {
		table: null,
		events: [],
	});
	assert.equal(store.getItem(oldPointer), null);
	assert.equal(store.getItem(retired), null);
});

{
	startPageInputs();

	const start = startLiveTable;

	const clockAction = moveLiveClock;

	const visit = (raw, isCheckpointValid) =>
		buildCheckpointStore({
			store: raw,
			exclusive: (operation) => operation(),
			isCheckpointValid,
		});

	describe("Shared live table", () => {
		it("1.17 and 7.07 restores the covered question and continues at the same active time", () => {
			const position = start();
			position.act("choose");
			const { table, engine } = position;
			const covered = clockAction(
				engine,
				table,
				"pause",
				table.runningSince + 900,
			);
			const raw = storeFixture(),
				keeper = visit(raw, engine.isCheckpointValid);
			keeper.saveCheckpointTransition(null, { table: covered, events: [] });
			const restored = keeper.loadPlayCheckpoint().table;
			const resumed = clockAction(engine, restored, "resume", 5000000);
			const direct = clockAction(
				engine,
				table,
				"clock",
				table.runningSince + 900,
			);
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
			const shown = clockAction(engine, resumed, "show", 5000020, {
				seat: table.turnSeat,
				id: table.question.id,
			});
			const directShown = clockAction(
				engine,
				direct,
				"show",
				direct.runningSince + 20,
				{ seat: table.turnSeat, id: table.question.id },
			);
			assert.deepEqual(shown.question, directShown.question);
			assert.deepEqual(shown.seatTimes, directShown.seatTimes);
		});

		it("1.18 a pointer failure leaves the old snapshot durable and stale revision cannot replace it", () => {
			const raw = storeFixture(),
				first = visit(raw, () => true);
			const { table } = start(ladder);
			const original = { ...table, game: "last-card" };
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
function buildTimedStore() {
	const store = storeFixture();
	let now = 100 * dayMs;
	const visit = () =>
		buildCheckpointStore({
			store,
			readClock: () => now,
			exclusive: (act) => act(),
			isCheckpointValid: () => true,
		});
	visit().saveCheckpointTransition(null, { table: base, events: [] });
	return {
		store,
		visit,
		advance: (days) => {
			now += days * dayMs;
		},
	};
}

it("a checkpoint is retained at 13 and 14 days and removed at 15 days after the last accepted move", () => {
	const { store, visit, advance } = buildTimedStore();
	advance(13);
	assert.equal(visit().loadPlayCheckpoint().table?.tableId, base.tableId);
	advance(1);
	assert.equal(visit().loadPlayCheckpoint().table?.tableId, base.tableId);
	advance(1);
	assert.equal(visit().loadPlayCheckpoint().table, null);
	assert.equal(store.getItem(CURRENT_GAME_KEY), null);
	assert.equal(store.getItem("cloudforest.table-checkpoint.last-card"), null);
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
