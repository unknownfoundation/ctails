// What a Forest table keeps in the browser across a reload: seats, names, settings, answers and the live question.

import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { buildPartLoader } from "../../../../src/cloudforest/adapters/parts.mjs";
import { bindSoundCues } from "../../../../src/cloudforest/adapters/sound-cues.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame,
	lastCardGame,
} from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildReviewPosition } from "../../../../src/cloudforest/build/review-states/review-position.mjs";
import forestSounds from "../../../../src/cloudforest/config/sounds.mjs";
import { startBoardViews } from "../../../../src/cloudforest/deferred-table.mjs";
import { findFlashQuestionForSlot as flashQuestionForSlot } from "../../../../src/cloudforest/engine/find-flash-question-for-slot.mjs";
import {
	bindAbout,
	showAboutSheet,
	startAboutSheet,
} from "../../../../src/cloudforest/features/about/about-sheet.mjs";
import { populatedAreas } from "../../../../src/cloudforest/features/setup/managers/areas.mjs";
import { readDeferredGames } from "../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import {
	bindQuestionWindowElements,
	questionWindow,
} from "../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { showGameChoice } from "../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import {
	bindTableOpening,
	playing,
	startPlayReview,
} from "../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { bindParts } from "../../../../src/cloudforest/features/table/managers/table-parts.mjs";
import { applyPlayIntent } from "../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import {
	act,
	active,
	answerKey,
	BOARD_SIZE,
	current,
	draft,
	flashKey,
	ladderKey,
	oneBoardDeck,
	oneBoardEngine,
	settingsKey,
	soundKey,
	visit,
} from "../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import {
	chunks,
	setup,
} from "../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { buildReviewTable } from "../../../fixtures/cloudforest/review-table-fixture.mjs";
import { storeFixture } from "../../../fixtures/cloudforest/table-fixtures.mjs";

readPageInputs();

const soundScript = buildBrowserBundle(
	ROOT,
	{
		contents:
			'import { buildSoundPreference } from "./src/shared/sound/sound-preference.mjs"; buildSoundPreference({settings: SETTINGS, apiName: API, soundQuery: SOUND_QUERY, soundParameter: "sound"});',
		output: "sound.js",
	},
	BUNDLE_SETTINGS,
).text;

const openReview = (
	test,
	store,
	{
		search = "screen=table&game=flash&state=your-turn",
		sound = null,
		reviewGame = flashGame,
		reviewSearch = search,
	} = {},
) => {
	const { page } = setup(search, test);
	const address = new URLSearchParams(reviewSearch);
	const position = {
		...(reviewGame === lastCardGame
			? buildReviewTable(reviewGame.id, address)
			: buildReviewPosition(reviewGame, address, { seed: 17 }).table),
		tableId: "review-table",
	};
	const fields = Object.fromEntries(
		Object.entries(position).map(([key, value]) => [key, [value]]),
	);
	const fixtureQuery = new URLSearchParams(address);
	for (const key of ["sound"]) fixtureQuery.delete(key);
	fixtureQuery.sort();
	const positions = {
		[fixtureQuery.toString()]: Object.fromEntries(
			Object.keys(position).map((key) => [key, 0]),
		),
	};
	const paints = [],
		destinations = [],
		storeAccesses = [];
	const noop = () => undefined;
	test.after(() => Reflect.deleteProperty(globalThis, "location"));
	globalThis.location = {
		assign: (destination) => destinations.push(destination),
	};
	const view = globalThis.window;
	Object.defineProperty(view, "localStorage", {
		get() {
			storeAccesses.push("localStorage");
			return store;
		},
	});
	view.CTales.parts.start = () => ({
		retry: async (name) => ({
			state: "ready",
			content: {
				...chunks,
				[`review-${reviewGame.id}`]: { fields, positions },
			}[name],
		}),
	});
	if (sound) view.CTales.forestSound = sound;
	buildPartLoader();
	page.getElementById("table-style-end").before = (sheet) => sheet.onload();
	bindParts({
		readQuestionWindow: () => questionWindow,
		bindQuestionWindowElements,
		bindHandRail: noop,
		bindPauseCover: noop,
	});
	bindTableOpening({
		readDeferredGames,
		applyBackCover: noop,
		clearPreviousView: noop,
		clearTurnLightHold: noop,
		applyPlayingPosition: (table, events) =>
			paints.push({
				tableId: table.tableId,
				covers: [...table.covers],
				events: events.map((event) => event.type),
			}),
		loadBoardViews: startBoardViews,
		startShufflePreview: noop,
		startPlayClock: noop,
		showReviewNotice: noop,
		readAreaOrder: () => populatedAreas,
		readCheckpointStore: () => assert.fail("review reads live checkpoint"),
		readPreferences: () => assert.fail("review reads live preferences"),
		readAnswerHistory: () => assert.fail("review reads live history"),
	});
	// A previous review may have mounted its own question. This page starts a new shell.
	bindQuestionWindowElements(null, null);
	page.documentElement.classList.replace = noop;
	bindSoundCues();
	bindAbout({ isOpeningBlocked: () => false });
	startAboutSheet();
	const about = page.getElementById("about"),
		close = about.querySelector('[data-do="close"]');
	const frame = {
		startPlayReview: () => startPlayReview(reviewGame.id),
		pauseGame: () => applyPlayIntent("pause"),
		showGameChoice,
		showAboutSheet,
	};
	return { frame, paints, destinations, storeAccesses, about, close };
};

const openSound = (store, search) => {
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
};

for (const [caseName, seedStore] of [
	["empty store", async () => storeFixture()],
	["stored position", async () => (await active()).store],
]) {
	it(
		"restores, pauses and goes home from a review without accessing storage (" +
			caseName +
			")",
		async (test) => {
			const store = await seedStore();
			const writes = store.writes.slice();
			const { frame, paints, destinations, storeAccesses } = openReview(
				test,
				store,
			);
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
		async (test) => {
			const { store } = await active();
			if (savedSound !== null) store.setItem(soundKey, savedSound);
			const liveSound = openSound(store, "");
			assert.equal(liveSound.isOn(), isOn);
			assert.equal(store.getItem(soundKey), savedSound);
			const forestKeys = [current, flashKey, settingsKey, answerKey];
			const records = forestKeys.map((key) => store.getItem(key));
			assert.ok(records.every((record) => record !== null));
			const writes = store.writes.length;
			const search = "screen=table&game=flash&state=your-turn&sound=off";
			const reviewSound = openSound(store, search);
			const { frame, about, close, storeAccesses } = openReview(test, store, {
				search,
				sound: reviewSound,
			});
			assert.equal(await frame.startPlayReview(), true);
			assert.equal(reviewSound.isOn(), false);

			frame.showAboutSheet();
			assert.equal(about.open, true);
			assert.equal(store.getItem(soundKey), savedSound);
			await close.fire("click");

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
	await next.play.applyPlayCheckpoint();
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

const TURN_NOT_PREPARED = /No prepared table.*turn=7/;
it("refuses an unprepared turn and lets the registered second seat act", async (test) => {
	let defaultSeat;
	for (const [search, reviewSearch, expected] of [
		[
			"screen=table&game=last-card&state=your-turn",
			"screen=table&game=last-card&state=your-turn",
			null,
		],
		[
			"screen=table&game=last-card&state=your-turn&turn=7",
			"screen=table&game=last-card&state=your-turn",
			false,
		],
		[
			"screen=table&game=last-card&state=your-turn&turn=2",
			"screen=table&game=last-card&state=your-turn&turn=2",
			"2",
		],
	]) {
		const { frame } = openReview(test, storeFixture(), {
			search,
			reviewSearch,
			reviewGame: lastCardGame,
		});
		if (expected === false) {
			await assert.rejects(frame.startPlayReview(), TURN_NOT_PREPARED);
			continue;
		}
		assert.equal(await frame.startPlayReview(), true, search);
		assert.equal(playing.table.seats.length, 4);
		defaultSeat ??= playing.table.turnSeat;
		assert.equal(playing.table.turnSeat, expected ?? defaultSeat);
	}
});
