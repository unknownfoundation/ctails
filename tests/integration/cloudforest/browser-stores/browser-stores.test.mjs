// The browser stores of a Forest table across old checkpoints, settings versions and recorded right answers.

import assert from "node:assert/strict";
import { it } from "node:test";
import { buildCheckpointStore as buildRecoveryStore } from "../../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { gameData } from "../../../../src/cloudforest/adapters/game-tables.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	bindAddressOpening,
	startAddress,
} from "../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import { readSetupAreas } from "../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	startLostGameRecovery,
	startReplacementGame,
	takeLostGame,
} from "../../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import { hideSetup } from "../../../../src/cloudforest/features/setup/managers/setup.mjs";
import {
	bindStartTable,
	startGame,
} from "../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { readDeferredGames } from "../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { buildPlaySession } from "../../../../src/cloudforest/features/table/managers/play-session.mjs";
import {
	applyPlayingCheckpointRecovery,
	bindTableOpening,
	startPlaying,
} from "../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { bindParts } from "../../../../src/cloudforest/features/table/managers/table-parts.mjs";
import { paintPlayingTable } from "../../../../src/cloudforest/features/table/views/playing-table.mjs";
import {
	act,
	active,
	answerKey,
	BOARD_SIZE,
	current,
	draft,
	engine,
	finished,
	flashKey,
	ids,
	ladderKey,
	mountTableBoard,
	settingsKey,
	soundKey,
	startInputs,
	visit,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { setup } from "../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import {
	buildCheckpointStore,
	storedSnapshot,
	storeFixture,
	storeSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

readPageInputs();

const SAVED_RESULT_REVISION = 3;

const openPlainForest = async (test, store, recover = false) => {
	const { preferences } = visit(store);
	const { page, notices, state } = setup("", test);
	const keeper = recover
		? buildRecoveryStore({
				store,
				origin: globalThis.window,
				readClock: () => 0,
				fingerprint: gameData.fingerprint,
				...startLostGameRecovery({
					readAreas: readSetupAreas,
					startTable: startGame,
					isSetupReview: () => false,
				}),
			})
		: buildCheckpointStore({
				store,
				exclusive: (operation) => operation(),
				fingerprint: "sheet",
				validate: engine.isCheckpointValid,
			});
	const painted = [];
	const noop = () => undefined;
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.getComputedStyle = () => ({ getPropertyValue: () => "100ms" });
	globalThis.window.history = { state: null };
	globalThis.window.setTimeout = noop;
	const surface = page.getElementById("table");
	if (recover) {
		mountTableBoard(page);
		page.getElementById("table-style-end").before = (sheet) => sheet.onload();
		let question;
		bindParts({
			readQuestionWindow: () => question,
			bindQuestionWindowElements: (element) => {
				question = element;
			},
			bindHandRail: noop,
			bindPauseCover: noop,
		});
	}
	bindTableOpening({
		readCheckpointStore: () => keeper,
		readPreferences: () => preferences,
		readAnswerHistory: () => state.answerHistory,
		takeLostGame: recover ? takeLostGame : () => null,
		startReplacementGame,
		readDeferredGames,
		applyBackCover: noop,
		clearPreviousView: noop,
		clearTurnLightHold: noop,
		readAreaOrder: readSetupAreas,
		applyAnswerIndex: state.applyAnswerIndex,
		loadBoardViews: noop,
		startAfterRules: noop,
		applySetupPrompt: noop,
		applyPlayHistoryGuard: noop,
		startPlayClock: noop,
		applyPlayingPosition: (position) => {
			painted.push(position);
			if (position) {
				hideSetup(true);
				paintPlayingTable({
					main: page.getElementById("main"),
					table: surface,
					game: position.game,
					hasHand: Boolean(position.rules.game.handSize),
					seatCount: position.seats.length,
				});
			}
		},
	});
	bindStartTable({
		applyPlayingCheckpointRecovery,
		startPlaying,
		applyTableResources: noop,
		loadBoardViews: noop,
	});
	bindAddressOpening({
		applyWrappedNames: noop,
		showAboutSheet: noop,
		applyQuietFocus: noop,
	});
	await startAddress();
	return {
		screen: page.getElementById("main").dataset.screen,
		notice: notices.plate.matches(":popover-open")
			? notices.words.textContent
			: null,
		painted,
	};
};

const assertOpensGameChoice = async (test, store) => {
	assert.deepEqual(await openPlainForest(test, store), {
		screen: "setup",
		notice: null,
		painted: [],
	});
};

const assertReplacedGame = (result, store, { game, key }) => {
	assert.equal(result.screen, "play");
	assert.equal(
		result.notice,
		"Your saved game couldn’t be restored, so a new one starts.",
	);
	assert.equal(result.painted.length, 1);
	assert.equal(result.painted[0].game, game);
	assert.equal(result.painted[0].results.length, 0);
	assert.equal(store.getItem(current), key);
	assert.equal(storedSnapshot(store).game, game);
};

it("a checkpoint with a mismatched deck fingerprint starts a new Flash table and shows the lost-game notice", async (test) => {
	const { store, play } = await active({
		test,
		gameId: "flash",
		way: "aloud",
		query: "",
	});
	await act(play, "choose");
	await act(play, "show");
	await act(play, "mark", { outcome: "right" });
	const compatible = storedSnapshot(store);
	const lawful = await openPlainForest(test, store, true);
	assert.equal(lawful.notice, null);
	assert.equal(lawful.painted[0].tableId, compatible.tableId);
	assert.equal(compatible.results.length, 1);
	const incompatible = { ...compatible, fingerprint: "previous-deck" };
	storeSnapshot(store, incompatible);

	const result = await openPlainForest(test, store, true);
	assertReplacedGame(result, store, { game: "flash", key: flashKey });
	assert.notEqual(result.painted[0].tableId, incompatible.tableId);
});

for (const { shape, pointer } of [
	{
		shape: "pointer to a missing checkpoint",
		pointer: ladderKey,
	},
	{
		shape: "malformed pointer",
		pointer: "invalid snapshot key",
	},
]) {
	it(
		"a " +
			shape +
			" discards an unpointed save and opens game choice without changing sound",
		async (test) => {
			const store = storeFixture();
			const unpointed = {
				...engine.start(draft, startInputs).table,
				runningSince: null,
			};
			assert.equal(engine.isCheckpointValid(unpointed), true);
			store.setItem(flashKey, JSON.stringify({ ...unpointed, savedAt: 0 }));
			store.setItem(current, pointer);
			store.setItem(soundKey, "off");

			await assertOpensGameChoice(test, store);
			assert.equal(store.getItem(current), null);
			assert.equal(store.getItem(flashKey), null);
			assert.equal(store.getItem(ladderKey), null);
			assert.equal(store.getItem(soundKey), "off");
			assert.equal(store.length, 1);
		},
	);
}

it("a settings write failure leaves the accepted answer and exact checkpoint durable", async () => {
	const table = visit();
	const write = table.store.setItem.bind(table.store);
	table.store.setItem = (key, value) => {
		if (key === settingsKey) throw Error("write denied");
		write(key, value);
	};
	await table.play.start(draft);
	const visitNames = ["Changed", "", "Lin"];
	table.preferences.saveSeatNames(visitNames);
	await act(table.play, "choose");
	const id = table.play.table.question.id;
	await act(table.play, "show");
	await act(table.play, "mark", { outcome: "right" });
	assert.deepEqual(table.preferences.read().table, {
		...draft,
		names: visitNames,
	});
	assert.equal(table.store.getItem(settingsKey), null);
	const restored = visit(table.store);
	assert.deepEqual(restored.keeper.loadPlayCheckpoint().table, {
		...table.play.table,
		runningSince: null,
		covers: ["pause"],
	});
	assert.equal(storedSnapshot(table.store).revision, SAVED_RESULT_REVISION);
	assert.deepEqual(restored.history.buildAnsweredIds("one"), [id]);
});

it("a fully answered selection still deals and retains the recorded IDs", async () => {
	const { store, history, play } = visit();
	for (const id of ids) history.saveAnsweredId("one", id);
	await play.start(draft);
	assert.equal(play.table.zones.laid.length, BOARD_SIZE);
	assert.deepEqual(JSON.parse(store.getItem(answerKey)).ids, ids);
});

it("reveal and wrong add no ID, accepted right adds one", async () => {
	const { history, play } = visit();
	await play.start(draft);
	await act(play, "choose");
	await act(play, "show");
	assert.deepEqual(history.buildAnsweredIds("one"), []);
	await act(play, "mark", { outcome: "wrong" });
	assert.deepEqual(history.buildAnsweredIds("one"), []);
	await act(play, "next");
	await act(play, "choose");
	const id = play.table.question.id;
	await act(play, "show");
	await act(play, "mark", { outcome: "right" });
	assert.deepEqual(history.buildAnsweredIds("one"), [id]);
});

it("returning to game choice cannot reset settings written by a later Start", async () => {
	const first = await finished();
	const second = visit(first.store, engine, "started-during-home");
	const keeper = buildCheckpointStore({
		store: first.store,
		validate: engine.isCheckpointValid,
		exclusive: async (operation) => {
			const result = operation();
			await second.play.start(draft);
			return result;
		},
	});
	const home = buildPlaySession({
		engine,
		keeper,
		preferences: first.preferences,
		paint: () => undefined,
	});
	await home.clearPlaySession();
	assert.equal(storedSnapshot(first.store).tableId, "started-during-home");
	assert.deepEqual(first.preferences.read().table, draft);
});

it("an orphaned retired Ladder checkpoint is removed without a lost-game notice", async (test) => {
	const store = storeFixture();
	const retired = "cloudforest.game.v17.ladder";
	store.setItem(retired, "{}");
	const result = await openPlainForest(test, store, true);
	assert.deepEqual(result, { screen: "setup", notice: null, painted: [] });
	assert.equal(store.getItem(retired), null);
});

it("a current pointer to a retired Ladder snapshot starts a fresh table with a lost-game notice", async (test) => {
	const store = storeFixture();
	const key = "cloudforest.game.v17.ladder";
	store.setItem(current, key);
	store.setItem(key, "{}");
	const result = await openPlainForest(test, store, true);
	assertReplacedGame(result, store, { game: "ladder", key: ladderKey });
	assert.equal(store.getItem(key), null);
});

it("a malformed Ladder checkpoint starts a fresh Ladder table and displays the lost-game notice", async (test) => {
	const store = storeFixture();
	store.setItem(current, ladderKey);
	store.setItem(ladderKey, "{");
	const result = await openPlainForest(test, store, true);
	assertReplacedGame(result, store, { game: "ladder", key: ladderKey });
});

it("a compatible current Flash record resumes the same table without a lost-game notice", async (test) => {
	const { store, play } = await active({
		test,
		gameId: "flash",
		way: "aloud",
		query: "",
	});
	const tableId = play.table.tableId;
	const result = await openPlainForest(test, store, true);
	assert.equal(result.screen, "play");
	assert.equal(result.notice, null);
	assert.equal(result.painted.length, 1);
	assert.equal(result.painted[0].tableId, tableId);
	assert.equal(result.painted[0].game, "flash");
	assert.equal(store.getItem(current), flashKey);
});

for (const [label, change] of [
	[
		"preceding format",
		(table) => {
			table.v = 18;
		},
	],
	[
		"other rules",
		(table) => {
			table.ruleFingerprint = "different";
		},
	],
	[
		"wrong entry shape",
		(table) => {
			table.rules = null;
		},
	],
]) {
	it(`a pointed Flash save with ${label} starts a fresh table and displays the lost-game notice`, async (test) => {
		const { store, play } = await active({
			test,
			gameId: "flash",
			way: "aloud",
			query: "",
		});
		const prior = storedSnapshot(store);
		assert.equal(prior.tableId, play.table.tableId);
		change(prior);
		storeSnapshot(store, prior);
		const result = await openPlainForest(test, store, true);
		assert.ok(
			result.painted.every(
				(table) => !table || table.tableId !== prior.tableId,
			),
		);
		assertReplacedGame(
			{ ...result, painted: result.painted.filter(Boolean) },
			store,
			{ game: "flash", key: flashKey },
		);
	});
}
