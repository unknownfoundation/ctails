// The browser stores of a Forest table across old checkpoints, settings versions and recorded right answers.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";
import { buildEndPrompt as endPrompt } from "../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPlaySession } from "../../../../src/cloudforest/features/table/managers/play-session.mjs";
import { flashGame as flash } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
	storedSnapshot,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

import {
	current,
	settingsKey,
	answerKey,
	soundKey,
	flashKey,
	ladderKey,
	MILLISECONDS_PER_SECOND,
	cards,
	ids,
	BOARD_SIZE,
	draft,
	engine,
	startInputs,
	defaults,
	visit,
	act,
	active,
	finished,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import "../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import "../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import "../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../../src/cloudforest/features/about/about-sheet.mjs";
import "../../../../src/cloudforest/features/about/about-adapter.mjs";
import "../../../../src/cloudforest/features/setup/managers/setup.mjs";
import "../../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../../src/cloudforest/features/ending/views/ending-report.mjs";

startPageInputs();

const SAVED_RESULT_REVISION = 3;

const SETTINGS_VERSION = 7;

async function assertOpensGameChoice(store) {
	assert.deepEqual(await openPlainForest(store), {
		screen: "setup",
		notice: null,
		painted: [],
	});
}

async function openPlainForest(store) {
	const { keeper, preferences } = visit(store);
	const notice = { hidden: true },
		noticeText = {},
		main = { dataset: { screen: "opening" } };
	const ignorePageEffects = () => undefined;
	const painted = [];
	await runForestModules({
		paths: [
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/setup/managers/start-table.mjs",
			"features/setup/managers/address-opening.mjs",
		],
		source: "",
		sandbox: {
			GAME: { collect: "collect" },
			GAME_LAST_CARD: "last-card",
			endPrompt,
			isMotionBusy: false,
			lastCardGame: null,
			collectGame: null,
			START: "start",
			STORE_NOTICE: "store-notice",
			seatsParameter: "seats",
			ANSWERS_ALOUD: "aloud",
			parameterNames: {
				screen: "screen",
				state: "state",
				game: "game",
				rules: "rules",
				dialog: "dialog",
				turn: "turn",
				critter: "critter",
				step: "step",
				answers: "answers",
				notice: "notice",
			},
			address: new URLSearchParams(),
			URLSearchParams,
			location: { search: "" },
			isSetupReviewActive: false,
			gameData: {
				games: ["flash"],
				offers: { flash: {} },
				rulesPages: { flash: "rules-flash.html" },
			},
			populatedAreas: ["one"],
			RULES_OPEN: "rules-open",
			PAUSE_RULES: '[data-paused-tool="rules"]',
			readScheduledGames: () => ({ flash }),
			decks: new Map([["one", cards]]),
			buildTableEngine: () => engine,
			buildPlaySession,
			buildSeededRandom: ignorePageEffects,
			lostGame: null,
			checkpointStore: keeper,
			tableSettingsStore: preferences,
			answerHistory: undefined,
			loadAnswerIndex: ignorePageEffects,
			loadDecks: ignorePageEffects,
			loadTable: ignorePageEffects,
			loadBoardViews: ignorePageEffects,
			performance: { now: () => 0 },
			structuredClone,
			answerSecondsOf: (milliseconds) => milliseconds / MILLISECONDS_PER_SECOND,
			readMilliseconds: () => MILLISECONDS_PER_SECOND,
			window: {
				history: { state: null },
				addEventListener: ignorePageEffects,
				clearInterval: ignorePageEffects,
				setInterval: ignorePageEffects,
			},
			pageDocument: {
				addEventListener: ignorePageEffects,
				getElementById: (id) => {
					if (id === "store-notice") {
						return notice;
					}
					if (id === "rules-open") {
						return { href: "" };
					}
					return null;
				},
			},
			stackedArrangement: { addEventListener: ignorePageEffects },
			table: { dataset: {} },
			main,
			setup: {},
			setupDialogElement: {},
			findElement: (selector) => {
				if (selector === "span") {
					return noticeText;
				}
				if (selector === '[data-paused-tool="rules"]') {
					return { href: "" };
				}
				return null;
			},
			selectElements: () => [],
			paintWrappedNames: ignorePageEffects,
			readChosenSetupValue: ignorePageEffects,
			applySeatCount: ignorePageEffects,
			startEntranceGrowth: ignorePageEffects,
			startLogoPressTwinkle: ignorePageEffects,
			scheduleMotionTask: ignorePageEffects,
			formatWord: (key) => key,
			recordPosition: (table) => painted.push(table),
			showPartError: (error) => {
				throw error;
			},
		},
		options: {
			beforeInitialize: `
    const paintTable = applyPlayingPosition;
    applyPlayingPosition = (position, events) => position ? recordPosition(position) : paintTable(position, events);
  `,
		},
	});
	return {
		screen: main.dataset.screen,
		notice: notice.hidden ? null : noticeText.textContent,
		painted,
	};
}

it("a checkpoint with a mismatched deck fingerprint opens game choice", async () => {
	const { store, play } = await active();
	await act(play, "choose");
	await act(play, "show");
	await act(play, "mark", { outcome: "right" });
	const compatible = storedSnapshot(store);
	assert.equal(engine.isCheckpointValid(compatible), true);
	assert.equal(compatible.results.length, 1);
	storeSnapshot(store, { ...compatible, fingerprint: "previous-deck" });

	await assertOpensGameChoice(store);
	assert.equal(store.getItem(current), null);
	assert.equal(store.getItem(flashKey), null);
	await assertOpensGameChoice(store);
});

for (const { shape, pointer, head } of [
	{
		shape: "pointer to a missing checkpoint",
		pointer: ladderKey,
	},
	{
		shape: "malformed pointer",
		pointer: "invalid snapshot key",
	},
	{
		shape: "pointer to malformed JSON",
		pointer: ladderKey,
		head: "{",
	},
]) {
	it(
		"a " +
			shape +
			" discards an unpointed save and opens game choice without changing sound",
		async () => {
			const store = storeFixture();
			const unpointed = {
				...engine.start(draft, startInputs).table,
				runningSince: null,
			};
			assert.equal(engine.isCheckpointValid(unpointed), true);
			store.setItem(flashKey, JSON.stringify({ ...unpointed, savedAt: 0 }));
			store.setItem(current, pointer);
			if (head !== undefined) store.setItem(pointer, head);
			store.setItem(soundKey, "off");

			await assertOpensGameChoice(store);
			assert.equal(store.getItem(current), null);
			assert.equal(store.getItem(flashKey), null);
			assert.equal(store.getItem(ladderKey), null);
			assert.equal(store.getItem(soundKey), "off");
			assert.equal(store.length, 1);
		},
	);
}

it("restores a pointed-to checkpoint and removes unpointed current snapshots", async () => {
	const { store, play } = await active();
	store.setItem(ladderKey, "stray");
	const { table } = visit(store).keeper.loadPlayCheckpoint();
	assert.equal(table.tableId, play.table.tableId);
	assert.deepEqual(table.covers, ["pause"]);
	assert.equal(store.getItem(ladderKey), null);
});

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

it("resets the current table settings while preserving names by slot", () => {
	const { store, preferences } = visit();
	preferences.save(draft, "reset-table");
	preferences.clearTableSettings();
	assert.deepEqual(preferences.buildNewTableSettings(defaults), {
		...defaults,
		names: draft.names,
	});
	assert.deepEqual(JSON.parse(store.getItem(settingsKey)), {
		v: SETTINGS_VERSION,
		names: draft.names,
		table: null,
	});
});

it("drops a stored value from another settings version", () => {
	const { store, preferences } = visit();
	const OLD_SETTINGS_VERSION = 4;
	const obsolete = JSON.stringify({
		v: OLD_SETTINGS_VERSION,
		names: ["Earlier"],
		table: null,
	});
	store.setItem(settingsKey, obsolete);
	preferences.clearTableSettings();
	assert.deepEqual(preferences.read(), { names: [], table: null });
	assert.equal(store.getItem(settingsKey), null);
});

it("returning to game choice cannot reset settings written by a later Start", async () => {
	const first = await finished();
	const second = visit(first.store, engine, "started-during-home");
	const keeper = buildCheckpointStore({
		store: first.store,
		isCheckpointValid: engine.isCheckpointValid,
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
