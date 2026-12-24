// What a Forest table keeps in the browser across a reload: seats, names, settings, answers and the live question.
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildBrowserBundle } from "../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";
import forestSounds from "../../../../src/cloudforest/config/sounds.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { buildEndPrompt as endPrompt } from "../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildTableSettings } from "../../../../src/cloudforest/adapters/table-settings.mjs";
import { buildAnswerHistory } from "../../../../src/cloudforest/adapters/answer-history.mjs";
import { buildPlaySession } from "../../../../src/cloudforest/features/table/managers/play-session.mjs";
import { findFlashQuestionForSlot as flashQuestionForSlot } from "../../../../src/cloudforest/features/table/engine/games/game-flash.mjs";
import { flashGame as flash } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { bindReadingSheet } from "../../../../src/shared/windows/bind-reading-sheet.mjs";
import {
	buildCheckpointStore,
	storeFixture,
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
	oneBoardDeck,
	oneBoardEngine,
	exclusive,
	startInputs,
	visit,
	act,
	active,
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

const soundScript = buildBrowserBundle(
	ROOT,
	{
		contents:
			'import { startSound } from "./src/shared/sound/sound-preference.mjs"; startSound(SETTINGS, API, SOUND_QUERY);',
		output: "sound.js",
	},
	BUNDLE_SETTINGS,
).text;

function openReview(store, search = "game=flash&state=choose", sound = null) {
	const rulesLink = { href: "" },
		pauseRulesLink = { href: "" };
	const address = new URLSearchParams(search);
	const position = engine.start(draft, {
		...startInputs,
		tableId: "review-table",
	}).table;
	const fields = Object.fromEntries(
		Object.entries(position).map(([key, value]) => [key, [value]]),
	);
	const fixtureQuery = new URLSearchParams(address);
	for (const key of ["sound", "notice", "dialog", "ceremony"])
		fixtureQuery.delete(key);
	fixtureQuery.sort();
	const positions = {
		[fixtureQuery.toString()]: Object.fromEntries(
			Object.keys(position).map((key) => [key, 0]),
		),
	};
	const paints = [],
		destinations = [],
		storeAccesses = [];
	const ignorePageEffects = () => undefined;
	const window = {
		addEventListener: ignorePageEffects,
		get localStorage() {
			storeAccesses.push("localStorage");
			return store;
		},
	};
	const heading = { focus: ignorePageEffects },
		close = new EventTarget();
	const trigger = Object.assign(new EventTarget(), {
		focus: ignorePageEffects,
	});
	const about = Object.assign(new EventTarget(), {
		open: false,
		querySelector: (selector) => (selector === "h2" ? heading : close),
		showModal() {
			this.open = true;
		},
		close() {
			this.open = false;
			this.dispatchEvent(new Event("close"));
		},
	});
	const frame = runForestModules({
		paths: [
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/about/about-sheet.mjs",
			"features/about/about-adapter.mjs",
		],
		source: `
    const paintEmptyTable = applyPlayingPosition;
    applyPlayingPosition = (position,events) => position ? recordPaint(position,events) : paintEmptyTable(position,events);
    ({startPlayReview:()=>startPlayReview('flash'), pauseGame:()=>applyPlayIntent('pause'), showGameChoice, showAboutSheet});
  `,
		sandbox: {
			address,
			URLSearchParams,
			structuredClone,
			showReviewNotice: ignorePageEffects,
			parameterNames: {
				state: "state",
				screen: "screen",
				game: "game",
				card: "card",
				sound: "sound",
				notice: "notice",
				dialog: "dialog",
				ceremony: "ceremony",
				critter: "critter",
			},
			GAME: { collect: "collect" },
			GAME_LAST_CARD: "last-card",
			STATE_LATE: "late",
			STATE_ROUND: "round",
			COVER_SLEPT: "slept",
			CREATURE_HEDGEHOG: "hedgehog",
			CREATURE_MUSHROOM: "mushroom",
			endPrompt,
			isMotionBusy: false,
			lastCardGame: null,
			collectGame: null,
			readScheduledGames: () => ({ flash }),
			buildTableEngine: () => engine,
			buildPlaySession,
			decks: new Map([["one", cards]]),
			populatedAreas: ["one"],
			gameData: {
				offers: { flash: {} },
				shared: {},
				rulesPages: { flash: "rules-flash.html" },
			},
			RULES_OPEN: "rules-open",
			PAUSE_RULES: '[data-paused-tool="rules"]',
			buildSeededRandom: ignorePageEffects,
			loadPart: () => ({ fields, positions }),
			loadTable: ignorePageEffects,
			loadDecks: ignorePageEffects,
			loadBoardViews: ignorePageEffects,
			answerSecondsOf: (milliseconds) => milliseconds / MILLISECONDS_PER_SECOND,
			performance: { now: () => 0 },
			window,
			pageDocument: {
				addEventListener: ignorePageEffects,
				getElementById: (id) => {
					if (id === "about") {
						return about;
					}
					if (id === "rules-open") {
						return rulesLink;
					}
					return null;
				},
				documentElement: { classList: { replace: ignorePageEffects } },
			},
			stackedArrangement: { addEventListener: ignorePageEffects },
			table: { dataset: {} },
			main: { dataset: {} },
			findElement: (selector) => {
				if (selector === '[data-opens="about"]') {
					return trigger;
				}
				if (selector === '[data-paused-tool="rules"]') {
					return pauseRulesLink;
				}
				return null;
			},
			selectElements: () => [],
			setupDialogElement: { hidden: true },
			questionWindow: null,
			bindReadingSheet,
			play: sound?.play ?? ignorePageEffects,
			applyFocusReturn: (opener) => opener.focus(),
			checkpointStore: buildCheckpointStore({ origin: window, exclusive }),
			tableSettingsStore: buildTableSettings({ origin: window }),
			answerHistory: buildAnswerHistory({
				origin: window,
				areas: { one: ids },
			}),
			location: { assign: (destination) => destinations.push(destination) },
			showGameProblem: (error) => {
				throw error;
			},
			recordPaint: (table, events) =>
				paints.push({
					tableId: table.tableId,
					covers: [...table.covers],
					events: Array.from(events, (event) => event.type),
				}),
		},
	});
	return { frame, paints, destinations, storeAccesses, about, close };
}

function openSound(store, search) {
	const window = {};
	runInNewContext(soundScript, {
		window,
		API: "tableSound",
		SETTINGS: forestSounds,
		URLSearchParams,
		localStorage: store,
		SOUND_QUERY: new URLSearchParams(search),
		document: { documentElement: {}, querySelector: () => null },
	});
	return window.CTales.tableSound;
}

for (const [caseName, seedStore] of [
	["empty store", async () => storeFixture()],
	["stored position", async () => (await active()).store],
]) {
	it(
		"restores, pauses and goes home from a review without accessing storage (" +
			caseName +
			")",
		async () => {
			const store = await seedStore();
			const writes = store.writes.slice();
			const { frame, paints, destinations, storeAccesses } = openReview(store);
			assert.equal(await frame.startPlayReview(), true);
			await frame.pauseGame();
			await frame.showGameChoice();
			assert.deepEqual(paints, [
				{ tableId: "review-table", covers: [], events: [] },
				{
					tableId: "review-table",
					covers: ["pause"],
					events: ["resumeRequired"],
				},
			]);
			assert.deepEqual(destinations, ["index.html"]);
			assert.deepEqual(storeAccesses, []);
			assert.deepEqual(store.writes, writes);
		},
	);
}

for (const [caseName, savedSound, isOn] of [
	["an absent sound key", null, true],
	["a stored sound-off key", "off", false],
]) {
	it(
		"opening and dismissing a quiet review dialog preserves " +
			caseName +
			" and all Forest stores",
		async () => {
			const { store } = await active();
			if (savedSound !== null) store.setItem(soundKey, savedSound);
			const liveSound = openSound(store, "");
			assert.equal(liveSound.isOn(), isOn);
			assert.equal(store.getItem(soundKey), savedSound);
			const forestKeys = [current, flashKey, settingsKey, answerKey];
			const records = forestKeys.map((key) => store.getItem(key));
			assert.ok(records.every((record) => record !== null));
			const writes = store.writes.length;
			const search = "game=flash&state=choose&sound=off";
			const reviewSound = openSound(store, search);
			const { frame, about, close, storeAccesses } = openReview(
				store,
				search,
				reviewSound,
			);
			assert.equal(await frame.startPlayReview(), true);
			assert.equal(reviewSound.isOn(), false);

			frame.showAboutSheet();
			assert.equal(about.open, true);
			assert.equal(store.getItem(soundKey), savedSound);
			close.dispatchEvent(new Event("click"));

			assert.equal(about.open, false);
			assert.equal(store.getItem(soundKey), savedSound);
			assert.equal(openSound(store, "").isOn(), isOn);
			assert.deepEqual(
				forestKeys.map((key) => store.getItem(key)),
				records,
			);
			assert.deepEqual(store.writes.slice(writes), []);
			assert.deepEqual(storeAccesses, []);
		},
	);
}

it("restores the whole live question behind pause and removes an interrupted candidate", async () => {
	const { store, play } = await active();
	await act(play, "choose");
	store.setItem(
		ladderKey,
		JSON.stringify({ ...play.table, game: "ladder", savedAt: 0 }),
	);
	const next = visit(store);
	await next.play.loadPlayCheckpoint();
	assert.deepEqual(next.play.table, {
		...play.table,
		runningSince: null,
		covers: ["pause"],
	});
	assert.equal(store.getItem(ladderKey), null);
});

it("keeps seats, names and settings after reload", async () => {
	const { store } = await active();
	const { preferences } = visit(store);
	assert.deepEqual(preferences.read().table, draft);
});

it("keeps accepted right IDs after reload", async () => {
	const { store, play } = await active();
	await act(play, "choose");
	const id = play.table.question.id;
	await act(play, "show");
	await act(play, "mark", { outcome: "right" });
	assert.ok(visit(store).history.buildAnsweredIds("one").includes(id));
	assert.equal(JSON.parse(store.getItem(settingsKey)).table.game, "flash");
});

it("confirming a right answer in another seat keeps its first place in history", async () => {
	const table = visit(storeFixture(), oneBoardEngine);
	await table.play.start(draft);
	await act(table.play, "choose");
	const firstId = table.play.table.question.id;
	await act(table.play, "show");
	await act(table.play, "mark", { outcome: "right" });
	const confirmingSeat = table.play.table.results[0].seat;
	await act(table.play, "next");
	await act(table.play, "choose");
	const secondId = table.play.table.question.id;
	await act(table.play, "show");
	await act(table.play, "mark", { outcome: "right" });

	for (const outcome of ["right", "wrong"]) {
		const next = visit(table.store, oneBoardEngine, `repeat-${outcome}`);
		await next.play.start(draft);
		assert.equal(next.play.table.turnSeat, confirmingSeat);
		for (let turn = 0; turn < BOARD_SIZE; turn++) {
			const position = next.play.table;
			const {
				flash: { index, questions },
				pool,
				zones,
				results,
			} = position;
			const used = new Set(results.map((row) => row.id));
			const choices = next.play
				.actions()
				.filter((action) => action.type === "choose");
			const questionFor = ({ id }) =>
				flashQuestionForSlot({
					board: index,
					questions,
					capacity: pool.length,
					slot: zones.laid.indexOf(id),
					used,
					card: (targetId) => oneBoardDeck.find((card) => card.id === targetId),
				});
			const repeat = choices.find(
				(choice) =>
					questionFor(choice) === firstId && choice.seat !== confirmingSeat,
			);
			await next.play.applyPlayAction(
				repeat ?? choices.find((choice) => questionFor(choice) !== firstId),
			);
			if (repeat) break;
			await act(next.play, "show");
			await act(next.play, "mark", { outcome: "wrong" });
			await act(next.play, "next");
		}
		const repeatSeat = next.play.table.turnSeat;
		assert.notEqual(repeatSeat, confirmingSeat);
		assert.equal(next.play.table.question.id, firstId);
		await act(next.play, "show");
		const repeat = await act(next.play, "mark", { outcome });

		assert.deepEqual(
			repeat.events
				.filter((event) => event.type === "verdict")
				.map(({ id, seatOutcomes }) => ({
					id,
					seats: seatOutcomes.map(({ seat, outcome: seatOutcome }) => ({
						seat,
						outcome: seatOutcome,
					})),
				})),
			[{ id: firstId, seats: [{ seat: repeatSeat, outcome }] }],
		);
		assert.deepEqual(visit(table.store).history.buildAnsweredIds("one"), [
			firstId,
			secondId,
		]);
		assert.deepEqual(JSON.parse(table.store.getItem(answerKey)).ids, [
			firstId,
			secondId,
		]);
	}
});
