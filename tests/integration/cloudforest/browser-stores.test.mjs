// Exercise the browser storage table through accepted game actions.
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildBrowserBundle } from "../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
import forestSounds from "../../../src/cloudforest/config/sounds.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../src/cloudforest/features/setup/managers/start-table.mjs";
import "../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../src/cloudforest/features/about/about-sheet.mjs";
import "../../../src/cloudforest/features/about/about-adapter.mjs";
import "../../../src/cloudforest/features/setup/managers/setup.mjs";
import "../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../src/cloudforest/features/ending/views/ending-report.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { buildEndPrompt as endPrompt } from "../../../src/cloudforest/features/table/engine/table-scene.mjs";
import assert from "node:assert/strict";

import { describe, it } from "node:test";
import { setImmediate as afterClick } from "node:timers/promises";
import { runInNewContext } from "node:vm";
import { readEnding } from "../../../src/cloudforest/features/ending/views/ending-summary.mjs";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { buildAnswerHistory } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import { findFlashQuestionForSlot as flashQuestionForSlot } from "../../../src/cloudforest/features/table/engine/games/game-flash.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { bindReadingSheet } from "../../../src/shared/windows/bind-reading-sheet.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../support/cloudforest/board-game-position.mjs";
import {
	buildCheckpointStore,
	assertStoredCheckpoint,
	parseCheckpointTable,
	makeSeats,
	storeFixture,
	storeSnapshot,
	storedSnapshot,
} from "../../support/cloudforest/fixtures.mjs";
import { catalogue } from "../../support/cloudforest/read-setup-catalogue.mjs";

startPageInputs();

const current = "cloudforest.current-table-key";
const settingsKey = "cloudforest.settings";
const answerKey = "cloudforest.answered.one";
const soundKey = "sound";
const flashKey = "cloudforest.table-checkpoint.flash";
const ladderKey = "cloudforest.table-checkpoint.ladder";
const lastCardKey = "cloudforest.table-checkpoint.last-card";
const ALL_SEAT_COUNTS = [1, 2, 3, 4];
const DURABLE_LADDER_REVISION = 3;
const SAVED_RESULT_REVISION = 3;
const TEST_DECK_SIZE = 100;
const ANSWER_SECONDS = 120;
const ANSWER_WINDOW_MS = 120000;
const DEFAULT_ANSWER_SECONDS = 60;
const TABLE_SEED = 9;
const MAXIMUM_NAME_LENGTH = 20;
const MAXIMUM_SEATS = 4;
const MILLISECONDS_PER_SECOND = 1000;
const MAXIMUM_CHECKPOINT_BYTES_PER_CARD = 1800;
const CHECKPOINT_VERSION = 18;
const SETTINGS_VERSION = 7;
const cards = makeDeck(TEST_DECK_SIZE);
const ids = cards.map((card) => card.id);
const seats = makeSeats(2);
const BOARD_SIZE = 20;
const draft = {
	game: "flash",
	seats,
	names: ["Ada", "", "Lin"],
	way: "aloud",
	captionShown: false,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};
const engine = startBoardGame(flash, { seats: 2, cards }).engine;
const oneBoardDeck = cards.slice(0, BOARD_SIZE);
const oneBoardEngine = startBoardGame(flash, { cards: oneBoardDeck }).engine;
const LADDER_HEIGHT = 5;
const ladderDraft = {
	game: "ladder",
	seats,
	names: draft.names,
	way: "aloud",
	height: LADDER_HEIGHT,
	captionShown: true,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};
const ladderEngine = startBoardGame(ladder, {
	count: LADDER_HEIGHT,
	seats: 2,
	cards,
}).engine;
const exclusive = (operation) => operation();
const startInputs = { seed: TABLE_SEED, tableId: "first-table", now: 0 };
const defaults = {
	game: "flash",
	seats: makeSeats(1),
	areas: ["one"],
	way: "aloud",
	answerSeconds: DEFAULT_ANSWER_SECONDS,
	captionShown: true,
};
const newKeeper = (store, isCheckpointValid = engine.isCheckpointValid) =>
	buildCheckpointStore({ store, exclusive, isCheckpointValid });
const soundScript = buildBrowserBundle(
	ROOT,
	{
		contents:
			'import { startSound } from "./src/shared/sound/sound-preference.mjs"; startSound(SETTINGS, API, SOUND_QUERY);',
		output: "sound.js",
	},
	BUNDLE_SETTINGS,
).text;

function visit(
	store = storeFixture(),
	tableEngine = engine,
	tableId = startInputs.tableId,
) {
	const keeper = newKeeper(store, tableEngine.isCheckpointValid);
	const preferences = buildTableSettings({
		store,
		maximumCharacters: MAXIMUM_NAME_LENGTH,
		maximumSeats: MAXIMUM_SEATS,
	});
	const history = buildAnswerHistory({ store, areas: { one: ids } });
	const play = buildPlaySession({
		engine: tableEngine,
		keeper,
		preferences,
		answerHistory: history,
		areaOf: () => "one",
		now: () => 0,
		opening: () => ({ seed: TABLE_SEED, tableId }),
		paint: () => {},
	});
	return { store, keeper, preferences, history, play };
}

async function act(play, type, fields = {}) {
	const action = play
		.actions()
		.find(
			(row) =>
				row.type === type &&
				Object.entries(fields).every(([key, value]) => row[key] === value),
		);
	assert.ok(action, type + " at " + play.table.phase);
	return play.applyPlayAction(action);
}

async function active() {
	const table = visit();
	await table.play.start(draft);
	assert.ok(table.play.table, "the table started");
	table.history.saveAnsweredId("one", ids[0]);
	return table;
}

async function refuseNextFlashCheckpoint({ store, play }) {
	const write = store.setItem;
	store.setItem = (key, value) => {
		if (key === flashKey) throw new Error("checkpoint write denied");
		write(key, value);
	};
	try {
		await act(play, "choose");
	} finally {
		store.setItem = write;
	}
}

async function finished() {
	const table = await active();
	await finish(table.play);
	return table;
}

async function finish(play, check = () => {}) {
	for (let turn = 0; !play.table.report && turn < BOARD_SIZE; turn++) {
		await act(play, "choose");
		await act(play, "show");
		await act(play, "mark", { outcome: "right" });
		await act(play, "next");
		check();
	}
	assert.ok(play.table.report, "the longest board finished");
}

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
	function ignorePageEffects() {}
	const painted = [];
	await runForestModules(
		[
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/setup/managers/start-table.mjs",
			"features/setup/managers/address-opening.mjs",
		],
		"",
		{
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
			checkpoints: keeper,
			preferences,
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
				getElementById: (id) =>
					id === "store-notice"
						? notice
						: id === "rules-open"
							? { href: "" }
							: null,
			},
			stackedArrangement: { addEventListener: ignorePageEffects },
			table: { dataset: {} },
			main,
			setup: {},
			setupDialogElement: {},
			findElement: (selector) =>
				selector === "span"
					? noticeText
					: selector === '[data-paused-tool="rules"]'
						? { href: "" }
						: null,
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
		{
			beforeInitialize: `
    const paintTable = applyPlayingPosition;
    applyPlayingPosition = (position, events) => position ? recordPosition(position) : paintTable(position, events);
  `,
		},
	);
	return {
		screen: main.dataset.screen,
		notice: notice.hidden ? null : noticeText.textContent,
		painted,
	};
}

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
	function ignorePageEffects() {}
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
	const frame = runForestModules(
		[
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/about/about-sheet.mjs",
			"features/about/about-adapter.mjs",
		],
		`
    const paintEmptyTable = applyPlayingPosition;
    applyPlayingPosition = (position,events) => position ? recordPaint(position,events) : paintEmptyTable(position,events);
    ({startPlayReview:()=>startPlayReview('flash'), pause:()=>applyPlayIntent('pause'), showGameChoice, showAboutSheet});
  `,
		{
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
				getElementById: (id) =>
					id === "about" ? about : id === "rules-open" ? rulesLink : null,
				documentElement: { classList: { replace: ignorePageEffects } },
			},
			stackedArrangement: { addEventListener: ignorePageEffects },
			table: { dataset: {} },
			main: { dataset: {} },
			findElement: (selector) =>
				selector === '[data-opens="about"]'
					? trigger
					: selector === '[data-paused-tool="rules"]'
						? pauseRulesLink
						: null,
			selectElements: () => [],
			setupDialogElement: { hidden: true },
			questionWindow: null,
			bindReadingSheet,
			play: sound?.play ?? ignorePageEffects,
			applyFocusReturn: (opener) => opener.focus(),
			checkpoints: buildCheckpointStore({ origin: window, exclusive }),
			preferences: buildTableSettings({ origin: window }),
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
	);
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

async function paintConflict({ table, events }) {
	const notice = { hidden: true },
		covers = [];
	function ignorePresentation() {}
	const paint = runForestModules(
		[
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
		],
		"\npaintPlaying",
		{
			GAME: { collect: "collect" },
			GAME_LAST_CARD: "last-card",
			endPrompt,
			isMotionBusy: false,
			lastCardGame: null,
			collectGame: null,
			TABS_NOTICE: "notice-tabs",
			COVER_PAUSED: "paused",
			pageDocument: {
				addEventListener: ignorePresentation,
				getElementById: (id) => (id === "notice-tabs" ? notice : null),
			},
			window: {
				addEventListener: ignorePresentation,
				clearInterval: ignorePresentation,
			},
			stackedArrangement: { addEventListener: ignorePresentation },
			showTabsNotice: () => {
				notice.hidden = false;
			},
			hideQuestionWindow: ignorePresentation,
			paintGameCover: (on, reason) => covers.push({ on, reason }),
		},
	);
	await paint(table, events);
	return { noticeHidden: notice.hidden, covers };
}

describe("Browser stores at a Forest table", () => {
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
				const { frame, paints, destinations, storeAccesses } =
					openReview(store);
				assert.equal(await frame.startPlayReview(), true);
				await frame.pause();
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
			"N095 opening and dismissing a quiet review dialog preserves " +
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

	it("9.01 restores the whole live question behind pause and removes an interrupted candidate", async () => {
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

	it("9.02 keeps seats, names and settings after reload", async () => {
		const { store } = await active();
		const { preferences } = visit(store);
		assert.deepEqual(preferences.read().table, draft);
	});

	it("9.03 keeps accepted right IDs after reload", async () => {
		const { store, play } = await active();
		await act(play, "choose");
		const id = play.table.question.id;
		await act(play, "show");
		await act(play, "mark", { outcome: "right" });
		assert.ok(visit(store).history.buildAnsweredIds("one").includes(id));
		assert.equal(JSON.parse(store.getItem(settingsKey)).table.game, "flash");
	});

	it("N080 confirming a right answer in another seat keeps its first place in history", async () => {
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
			const next = visit(table.store, oneBoardEngine, "repeat-" + outcome);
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
						card: (id) => oneBoardDeck.find((card) => card.id === id),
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
						seats: seatOutcomes.map(({ seat, outcome }) => ({ seat, outcome })),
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

	it("9.04 commits a replacement in pointer order and leaves the prior game on failure", () => {
		const store = storeFixture();
		const old = { ...engine.start(draft, startInputs).table, game: "ladder" };
		storeSnapshot(store, old);
		const keeper = newKeeper(store, () => true);
		const before = store.writes.length;
		const next = keeper.start(engine, draft, {
			...startInputs,
			tableId: "replacement",
		});
		assert.equal(next.table?.tableId, "replacement");
		assert.deepEqual(store.writes.slice(before), [
			flashKey,
			current,
			ladderKey,
		]);
	});

	it("9.05 a new setup uses defaults and remembers typed names by slot", async () => {
		const { preferences } = await active();
		assert.deepEqual(preferences.buildNewTableSettings(defaults), {
			...defaults,
			names: draft.names,
		});
	});

	it("9.06 a new game keeps the recorded right IDs", async () => {
		const table = visit();
		for (const id of ids) table.history.saveAnsweredId("one", id);
		await table.play.start(draft);
		assert.deepEqual(table.history.buildAnsweredIds("one"), ids);
	});

	it("9.07 Play again opens setup without a checkpoint and Start commits a fresh position", async () => {
		const { store, preferences } = await finished();
		const again = preferences.read().table;
		assert.equal(store.getItem(current), null);
		const newTable = visit(store, engine, "replay");
		await newTable.play.start(again);
		assert.equal(storedSnapshot(store).tableId, "replay");
	});

	it("9.08 Play again reads the finished table’s seats, typed names and chosen settings", async () => {
		const { preferences } = await finished();
		assert.deepEqual(preferences.read().table, draft);
	});

	it("N091 leaving Play again setup before Start retains both seat names and creates no save", async () => {
		const { store, play, preferences } = visit();
		const choices = { ...draft, names: ["Ada", "Lin"] };
		await play.start(choices);
		await finish(play);
		const setups = [],
			destinations = [],
			pageErrors = [];
		function ignorePresentation() {}
		function endButton() {
			const button = new EventTarget();
			button.addEventListener("click", (event) => button.onclick?.(event));
			return button;
		}
		const again = endButton(),
			other = endButton();
		function dialog() {
			return Object.assign(new EventTarget(), {
				hidden: true,
				open: false,
				dataset: {},
				classList: { remove: ignorePresentation },
				showModal() {
					this.open = true;
				},
				close() {
					this.open = false;
				},
			});
		}
		const set = dialog(),
			rules = dialog();
		const elements = new Map([
			["set", set],
			["rules", rules],
			["end-again", again],
			["end-other", other],
			["start", {}],
		]);
		const fields = new Map(
			[
				".end-time",
				".end-owl",
				".end-winner",
				".end-game",
				".end-places",
				".end-misses",
				".missed",
				".end-collect",
				".set-mark use",
				".set-game",
				".set-of",
				".set-pages",
				".set-next",
				".r-body",
				".rules-owl",
				".r-deck",
				".r-close",
				"span",
				".r-title",
				".r-play",
			].map((selector) => [
				selector,
				{
					dataset: {},
					style: { setProperty: ignorePresentation },
					classList: { toggle: ignorePresentation },
					append: ignorePresentation,
					setAttribute: ignorePresentation,
					toggleAttribute: ignorePresentation,
					replaceChildren: ignorePresentation,
				},
			]),
		);
		const main = { dataset: {} };
		const paintEndingVisibility = runForestModules(
			[
				"features/table/managers/table-opening.mjs",
				"features/table/managers/table-session-actions.mjs",
				"features/table/managers/table-painting.mjs",
				"features/table/managers/table-leaving.mjs",
				"features/setup/managers/setup.mjs",
				"features/ending/managers/award-timing.mjs",
				"features/ending/managers/ending.mjs",
				"features/ending/views/ending-report.mjs",
			],
			`
      playing = finishedTable;
      paintEndGroup = () => null;
      paintSetupPrompt = ignorePresentation;
      applySetupPresentation = () => 0;
      tablePosition => {tableScene={endOwl:endPrompt(tablePosition,gameData.shared.owlVariants)}; return showPlayReport(tablePosition,false);};
    `,
			{
				GAME: { collect: "collect" },
				GAME_LAST_CARD: "last-card",
				endPrompt,
				isMotionBusy: false,
				lastCardGame: null,
				collectGame: null,
				preferences,
				finishedTable: play,
				END_AGAIN: "end-again",
				END_OTHER: "end-other",
				END_HEADING: "end-h",
				seatsParameter: "seats",
				START: "start",
				SET_NEXT: ".set-next",
				RESUME_CONTROL: ".r-play",
				soundOn: false,
				gameData: {
					offers: { flash: { seats: ALL_SEAT_COUNTS, ways: ["aloud"] } },
					shared: { owlVariants: { "ended.board-empty": ["Finished."] } },
				},
				main,
				setup: null,
				about: null,
				table: { dataset: {} },
				end: { dataset: {}, classList: { remove: ignorePresentation } },
				readEnding,
				seats: seats.map(({ id }) => ({ dataset: { p: id } })),
				readNameOf: (seat) => seat.dataset.p,
				formatTableClock: ignorePresentation,
				resolveOwlPrompt: ignorePresentation,
				owlText: ignorePresentation,
				buildOwlLineParts: () => [],
				buildSeededRandom: ignorePresentation,
				OWL_SEED_OFFSET: 0,
				focusPlay: ignorePresentation,
				formatWord: (key) => key,
				formatGameName: (id) => id,
				pageDocument: {
					addEventListener: ignorePresentation,
					getElementById: (id) => elements.get(id) ?? null,
				},
				window: {
					addEventListener: ignorePresentation,
					scrollTo: ignorePresentation,
				},
				stackedArrangement: { addEventListener: ignorePresentation },
				findElement: (selector) => fields.get(selector) ?? null,
				selectElements: () => [],
				bindKeyAction: ignorePresentation,
				DRAW_ANIMAL_IMAGE: "img",
				NAME_INPUT: "name",
				loadAnswerIndex: ignorePresentation,
				loadTableStyles: ignorePresentation,
				loadDecks: ignorePresentation,
				loadPart: ignorePresentation,
				tableResources: ignorePresentation,
				clearPartError: ignorePresentation,
				isOutsideSheet: () => false,
				showAreasLine: ignorePresentation,
				focusQuiet: ignorePresentation,
				applyFocusReturn: ignorePresentation,
				play: ignorePresentation,
				ignorePresentation,
				applyRestoredSettings: (game, _allowed, position) =>
					setups.push({ game, position }),
				readPageNotices: () => ({ withdraw: ignorePresentation }),
				startGame: ignorePresentation,
				showPartError: (error) => pageErrors.push(error),
				showGameProblem: (error) => pageErrors.push(error),
				location: { assign: (destination) => destinations.push(destination) },
			},
		);
		await paintEndingVisibility(play.table);
		assert.equal(main.dataset.screen, "end");

		assert.equal(
			again.dispatchEvent(new Event("click", { cancelable: true })),
			false,
			"Play again handles the click",
		);
		await afterClick();

		assert.deepEqual(pageErrors, []);
		assert.equal(rules.open, false);
		assert.equal(set.open, true);
		assert.equal(set.dataset.page, "1");
		assert.equal(set.dataset.game, "flash");
		assert.deepEqual(setups, [{ game: "flash", position: choices }]);
		assert.equal(store.getItem(current), null);
		assert.equal(store.getItem(flashKey), null);

		assert.equal(
			set.dispatchEvent(new Event("cancel", { cancelable: true })),
			false,
			"setup handles dismissal",
		);
		assert.equal(set.open, false);
		assert.equal(store.getItem(current), null);
		assert.equal(store.getItem(flashKey), null);
		assert.deepEqual(visit(store).preferences.read(), {
			names: ["Ada", "Lin"],
			table: choices,
		});

		assert.equal(
			other.dispatchEvent(new Event("click", { cancelable: true })),
			false,
			"game choice handles the click",
		);
		await afterClick();

		assert.deepEqual(pageErrors, []);
		assert.deepEqual(destinations, ["index.html"]);
		assert.equal(store.getItem(current), null);
		assert.equal(store.getItem(flashKey), null);
		assert.deepEqual(visit(store).preferences.read(), {
			names: ["Ada", "Lin"],
			table: null,
		});
	});

	it("9.09 Play again keeps the right IDs even with a full history", async () => {
		const { store, preferences, history } = await finished();
		for (const id of ids) history.saveAnsweredId("one", id);
		await visit(store, engine, "again").play.start(preferences.read().table);
		assert.equal(
			visit(store).history.buildAnsweredIds("one").length,
			ids.length,
		);
	});

	for (const leaving of [
		{
			cases: ["9.10", "9.11", "9.12"],
			event: "confirmed End game",
			go: async ({ play }) => {
				await act(play, "pause");
				await act(play, "abandon");
			},
		},
		{
			cases: ["9.13", "9.14", "9.15"],
			event: "game choice",
			go: ({ play }) => play.clearPlaySession(),
		},
	]) {
		const { cases, event, go } = leaving;
		it(
			cases[0] + " " + event + " clears the snapshot and pointer",
			async () => {
				const table = await active();
				await go(table);
				assert.equal(table.store.getItem(current), null);
				assert.equal(table.store.getItem(flashKey), null);
			},
		);
		it(
			cases[1] + " " + event + " resets settings and remembers the typed names",
			async () => {
				const table = await active();
				await go(table);
				assert.deepEqual(visit(table.store).preferences.read(), {
					names: draft.names,
					table: null,
				});
			},
		);
		it(cases[2] + " " + event + " keeps the recorded right IDs", async () => {
			const table = await active();
			await go(table);
			assert.deepEqual(visit(table.store).history.buildAnsweredIds("one"), [
				ids[0],
			]);
			assert.equal(visit(table.store).preferences.read().table, null);
		});
	}

	it("9.16 finishing discards the position and a subsequent reload has no game", async () => {
		const { store } = await finished();
		assert.equal(store.getItem(flashKey), null);
		assert.equal(visit(store).keeper.loadPlayCheckpoint().table, null);
		assert.equal(JSON.parse(store.getItem(settingsKey)).table.game, "flash");
	});

	it("9.17 finishing keeps the settings through the result", async () => {
		const { preferences } = await finished();
		assert.deepEqual(preferences.read().table, draft);
	});

	it("9.18 finishing keeps the right IDs and settings through the result", async () => {
		const { history, preferences } = await finished();
		assert.ok(history.buildAnsweredIds("one").length >= BOARD_SIZE);
		assert.deepEqual(preferences.read().table, draft);
	});

	it("N092 reload resumes the final Flash verdict and Continue clears the save while keeping both right IDs", async () => {
		const { store, play } = visit(storeFixture(), oneBoardEngine);
		await play.start(draft);
		await act(play, "choose");
		const firstId = play.table.question.id;
		for (let turn = 0; turn < BOARD_SIZE - 1; turn++) {
			await act(play, "show");
			await act(play, "mark", { outcome: turn === 0 ? "right" : "wrong" });
			await act(play, "next");
			await act(play, "choose");
		}
		assert.deepEqual(visit(store).history.buildAnsweredIds("one"), [firstId]);
		const finalId = play.table.question.id;
		await act(play, "show");
		await act(play, "mark", { outcome: "right" });

		const judged = visit(store, oneBoardEngine);
		const restored = await judged.play.loadPlayCheckpoint();
		assert.equal(store.getItem(current), flashKey);
		assert.equal(restored.table?.phase, "judged");
		assert.deepEqual(restored.table.covers, ["pause"]);
		assert.equal(restored.table.question?.id, finalId);
		assert.equal(restored.table.results.at(-1)?.outcome, "right");
		assert.deepEqual(restored.events, []);
		assert.deepEqual(judged.history.buildAnsweredIds("one"), [
			firstId,
			finalId,
		]);
		await act(judged.play, "resume");
		const completed = await act(judged.play, "next");

		assert.deepEqual(
			completed.events
				.filter((event) => event.type === "ended")
				.map((event) => event.reason),
			["board-empty"],
		);
		assert.equal(store.getItem(current), null);
		assert.equal(store.getItem(flashKey), null);
		const reloaded = visit(store, oneBoardEngine);
		await reloaded.play.loadPlayCheckpoint();
		assert.equal(reloaded.play.table, null);
		assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [
			firstId,
			finalId,
		]);
	});

	it("9.20 the catalogue has no reset control for table settings", () => {
		assert.doesNotMatch(catalogue(), /reset\.open/);
	});

	it("9.21 browser-managed clearing empties history", async () => {
		const { store, history } = await active();
		store.removeItem(answerKey);
		assert.deepEqual(history.buildAnsweredIds("one"), []);
	});

	it("9.22 a refused game read keeps live progress and a new visit has no position", async () => {
		const { store, play } = await active();
		const get = store.getItem;
		store.getItem = (key) => {
			if (key === current) throw Error("read denied");
			return get(key);
		};
		await act(play, "choose");
		assert.ok(play.table.question);
		assert.equal(newKeeper(store).loadPlayCheckpoint().table, null);
	});

	it("9.23 a refused settings read keeps visit settings and a new visit uses defaults", async () => {
		const { store, preferences } = await active();
		store.getItem = () => {
			throw Error("read denied");
		};
		assert.deepEqual(preferences.read().table, draft);
		assert.deepEqual(visit(store).preferences.buildNewTableSettings(defaults), {
			...defaults,
			names: [],
		});
	});

	it("9.24 a refused answers read keeps visit answers and a new visit starts empty", () => {
		const { store, history } = visit();
		history.saveAnsweredId("one", ids[0]);
		store.getItem = () => {
			throw Error("read denied");
		};
		assert.deepEqual(history.buildAnsweredIds("one"), [ids[0]]);
		assert.deepEqual(visit(store).history.buildAnsweredIds("one"), []);
	});

	it("9.25 a refused game write keeps play in memory and retains the last whole durable position", async () => {
		const { store, play } = await active();
		const prior = storedSnapshot(store);
		store.setItem = () => {
			throw Error("write denied");
		};
		await act(play, "choose");
		await act(play, "show");
		assert.ok(play.table.question.revealed);
		assert.deepEqual(storedSnapshot(store), prior);
	});

	it("N083 a refused checkpoint reloads the previous table with both successful name edits", async () => {
		const { store, play, preferences } = await active();
		const second = visit(store);
		preferences.saveSeatNames(["Greta", "", "Lin"]);
		const names = second.preferences.read().names;
		names[2] = "Mika";
		second.preferences.saveSeatNames(names);
		const prior = storedSnapshot(store);

		await refuseNextFlashCheckpoint({ store, play });

		assert.equal(play.table.revision, 1);
		assert.equal(store.getItem(current), flashKey);
		assert.equal(prior.revision, 0);
		assert.deepEqual(storedSnapshot(store), prior);
		const reloaded = visit(store);
		await reloaded.play.loadPlayCheckpoint();
		assert.deepEqual(reloaded.play.table, { ...prior, covers: ["pause"] });
		assert.deepEqual(reloaded.preferences.readSettingsForTable(prior.tableId), {
			...draft,
			names: ["Greta", "", "Mika"],
		});
	});

	it("R08 End in a volatile visit leaves a later Start and its accepted answer intact and keeps its setup (E-add-01)", async () => {
		const first = await active();
		first.store.setItem(soundKey, "off");
		await refuseNextFlashCheckpoint(first);
		assert.equal(first.play.table.revision, 1);
		assert.equal(storedSnapshot(first.store).revision, 0);
		const second = visit(first.store, ladderEngine, "newer-durable-ladder");
		await second.play.start(ladderDraft);
		const id = second.play
			.actions()
			.find((action) => action.type === "play" && action.id !== ids[0]).id;
		await act(second.play, "play", { id });
		const questionId = second.play.table.question.id;
		await act(second.play, "show");
		await act(second.play, "mark", { outcome: "right" });
		const snapshot = first.store.getItem(ladderKey);
		const setup = first.store.getItem(settingsKey);
		const history = first.store.getItem(answerKey);

		await act(first.play, "pause");
		const ended = await act(first.play, "abandon");

		assert.deepEqual(ended.events, [{ type: "abandoned" }]);
		const reloaded = visit(first.store, ladderEngine);
		await reloaded.play.loadPlayCheckpoint();
		assert.deepEqual(
			[reloaded.play.table?.tableId, reloaded.play.table?.revision],
			["newer-durable-ladder", DURABLE_LADDER_REVISION],
		);
		assert.equal(first.store.getItem(current), ladderKey);
		assert.equal(first.store.getItem(ladderKey), snapshot);
		assert.equal(first.store.getItem(flashKey), null);
		assert.equal(first.store.getItem(answerKey), history);
		assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [
			ids[0],
			questionId,
		]);
		assert.equal(first.store.getItem(soundKey), "off");
		assert.deepEqual(
			reloaded.preferences.readSettingsForTable("newer-durable-ladder"),
			ladderDraft,
		);
		assert.equal(first.store.getItem(settingsKey), setup);
	});

	it("E-add-02 returning to game choice in a volatile visit keeps the later setup, checkpoint and answers", async () => {
		const first = await active();
		await refuseNextFlashCheckpoint(first);
		const second = visit(first.store, ladderEngine, "newer-ladder");
		await second.play.start(ladderDraft);
		const snapshot = first.store.getItem(ladderKey);
		const history = first.store.getItem(answerKey);

		await first.play.clearPlaySession();

		assert.equal(first.store.getItem(current), ladderKey);
		assert.equal(first.store.getItem(ladderKey), snapshot);
		assert.equal(first.store.getItem(answerKey), history);
		assert.deepEqual(
			visit(first.store).preferences.readSettingsForTable("newer-ladder"),
			ladderDraft,
		);
	});

	it("R08 End in a volatile visit can clear its own still-current durable checkpoint", async () => {
		const first = await active();
		await refuseNextFlashCheckpoint(first);
		assert.equal(first.play.table.revision, 1);
		assert.equal(storedSnapshot(first.store).revision, 0);

		await act(first.play, "pause");
		await act(first.play, "abandon");

		assert.equal(first.store.getItem(current), null);
		assert.equal(first.store.getItem(flashKey), null);
		assert.deepEqual(visit(first.store).history.buildAnsweredIds("one"), [
			ids[0],
		]);
		assert.deepEqual(visit(first.store).preferences.read(), {
			names: draft.names,
			table: null,
		});
	});

	for (const hasReplacement of [false, true]) {
		const result = hasReplacement
			? "preserves the later Ladder checkpoint and setup"
			: "clears its own checkpoint and keeps its setup";
		it(
			"E-R03 a volatile Flash board finishes with no stock and " + result,
			async () => {
				const first = await active();
				const { store, play } = first;
				await refuseNextFlashCheckpoint(first);
				assert.equal(storedSnapshot(store).revision, 0);
				if (hasReplacement)
					await visit(store, ladderEngine, "later-ladder").play.start(
						ladderDraft,
					);
				const expectedKey = hasReplacement ? ladderKey : null;
				const replacement = store.getItem(ladderKey);
				const setup = store.getItem(settingsKey);
				const history = store.getItem(answerKey);

				assert.equal(play.table.stock.length, 0);
				for (let turn = 0; turn < BOARD_SIZE; turn++) {
					if (turn !== 0) await act(play, "choose");
					await act(play, "show");
					await act(play, "mark", { outcome: "wrong" });
					await act(play, "next");
				}

				assert.equal(play.table.report.reason, "board-empty");
				assert.equal(play.table.completedTurns, BOARD_SIZE);
				assert.equal(store.getItem(current), expectedKey);
				assert.equal(store.getItem(flashKey), null);
				assert.equal(store.getItem(ladderKey), replacement);
				assert.equal(store.getItem(settingsKey), setup);
				assert.equal(store.getItem(answerKey), history);
				if (hasReplacement) {
					const scheduleMotionTask = visit(store, ladderEngine);
					assert.equal(
						(await scheduleMotionTask.play.loadPlayCheckpoint()).table?.tableId,
						"later-ladder",
					);
					assert.deepEqual(
						scheduleMotionTask.preferences.readSettingsForTable("later-ladder"),
						ladderDraft,
					);
				} else {
					const scheduleMotionTask = visit(store);
					assert.equal(
						(await scheduleMotionTask.play.loadPlayCheckpoint()).table,
						null,
					);
					assert.deepEqual(scheduleMotionTask.preferences.read().table, draft);
				}
			},
		);
	}

	it("9.26 a refused settings write keeps the chosen settings in the visit", () => {
		const { store, preferences } = visit();
		store.setItem = () => {
			throw Error("write denied");
		};
		preferences.save(draft);
		assert.deepEqual(preferences.read().table, draft);
	});

	it("9.27 a refused answers write keeps a new right ID in the visit", () => {
		const { store, history } = visit();
		store.setItem = () => {
			throw Error("write denied");
		};
		history.saveAnsweredId("one", ids[0]);
		assert.deepEqual(history.buildAnsweredIds("one"), [ids[0]]);
	});

	it("9.28 the longest seeded board holds one position, one settings record and unique bounded history", async () => {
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

	it("9.31 removes malformed values and starts without a position", () => {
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

	it("9.32 another tab can Start and a stale move cannot publish a mixed table", async () => {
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

	it("N084 a queued stale Last Card move pauses visibly and publishes no second checkpoint", async () => {
		const firstPosition = {
			tableId: "shared-last-card",
			v: CHECKPOINT_VERSION,
			revision: 0,
			game: "last-card",
			areas: ["one"],
			answerMs: ANSWER_WINDOW_MS,
			activeMs: 0,
			runningSince: null,
			covers: [],
			visible: true,
			phase: "pick",
			seats,
		};
		const store = storeFixture();
		storeSnapshot(store, firstPosition);
		const writeCount = store.writes.length;
		let releaseFirst;
		const held = new Promise((resolve) => {
			releaseFirst = resolve;
		});
		let pending = Promise.resolve();
		function lock(operation) {
			pending = pending.then(operation);
			return pending;
		}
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
		assert.deepEqual(await paintConflict(stale), {
			noticeHidden: false,
			covers: [{ on: true, reason: "paused" }],
		});
	});

	it("N085 End in an older tab reports the newer table and leaves its snapshot and history intact", async () => {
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
		await reloaded.play.loadPlayCheckpoint();
		assert.equal(reloaded.play.table.tableId, "newer-ladder");
		assert.equal(reloaded.play.table.revision, 1);
		assert.deepEqual(reloaded.history.buildAnsweredIds("one"), [ids[0]]);
		assert.deepEqual(first.store.writes.slice(writes), []);
		assert.deepEqual(stale.events, [{ type: "newerTableFound" }]);
		assert.deepEqual(first.play.table.covers, ["pause"]);
		assert.deepEqual(await paintConflict(stale), {
			noticeHidden: false,
			covers: [{ on: true, reason: "paused" }],
		});
	});

	it("9.33 either refused replacement write leaves the old game readable on reload", () => {
		for (const refused of [current, flashKey]) {
			const store = storeFixture();
			const original = ladderEngine.start(ladderDraft, startInputs).table;
			storeSnapshot(store, original);
			const write = store.setItem.bind(store);
			store.setItem = (key, value) => {
				if (key === refused) throw Error("write denied");
				write(key, value);
			};
			const next = newKeeper(store).start(engine, draft, {
				...startInputs,
				tableId: "replacement",
			});
			assert.equal(next.table?.tableId, "replacement");
			assert.equal(
				newKeeper(store, () => true).loadPlayCheckpoint().table.tableId,
				original.tableId,
			);
		}
	});

	it("N086 a refused replacement pointer leaves the complete old save and a removable orphan", async () => {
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
		await reloaded.play.loadPlayCheckpoint();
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

	it("N087 a published replacement beats its predecessor even when cleanup is interrupted", async () => {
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
		await reloaded.play.loadPlayCheckpoint();
		assert.deepEqual(reloaded.play.table, {
			...replacement,
			covers: ["pause"],
		});
		assert.equal(reloaded.play.table.tableId, "published-flash");
		assert.equal(first.store.getItem(ladderKey), null);
		assert.equal(first.store.getItem(current), flashKey);
		assert.deepEqual(storedSnapshot(first.store), replacement);
	});

	it("N088 a checkpoint with a mismatched deck fingerprint opens game choice", async () => {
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

	for (const { caseId, shape, pointer, head } of [
		{
			caseId: "N093",
			shape: "pointer to a missing checkpoint",
			pointer: ladderKey,
		},
		{
			caseId: "N094",
			shape: "malformed pointer",
			pointer: "invalid snapshot key",
		},
		{
			caseId: "N094",
			shape: "pointer to malformed JSON",
			pointer: ladderKey,
			head: "{",
		},
	]) {
		it(
			caseId +
				" a " +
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

	it("9.34 restores a pointed-to checkpoint and removes unpointed current snapshots", async () => {
		const { store, play } = await active();
		store.setItem(ladderKey, "stray");
		const { table } = visit(store).keeper.loadPlayCheckpoint();
		assert.equal(table.tableId, play.table.tableId);
		assert.deepEqual(table.covers, ["pause"]);
		assert.equal(store.getItem(ladderKey), null);
	});

	it("9.35 N082 a settings write failure leaves the accepted answer and exact checkpoint durable", async () => {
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

	it("9.36 a fully answered selection still deals and retains the recorded IDs", async () => {
		const { store, history, play } = visit();
		for (const id of ids) history.saveAnsweredId("one", id);
		await play.start(draft);
		assert.equal(play.table.zones.laid.length, BOARD_SIZE);
		assert.deepEqual(JSON.parse(store.getItem(answerKey)).ids, ids);
	});

	it("9.37 reveal and wrong add no ID, accepted right adds one", async () => {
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

	it("9.38 resets the current table settings while preserving names by slot", () => {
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

	it("9.39 drops a stored value from another settings version", () => {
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

	it("9.40 returning to game choice cannot reset settings written by a later Start", async () => {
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
			paint: () => {},
		});
		await home.clearPlaySession();
		assert.equal(storedSnapshot(first.store).tableId, "started-during-home");
		assert.deepEqual(first.preferences.read().table, draft);
	});
});
