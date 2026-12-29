// Stores, tables and checkpoint helpers that the Forest browser store tests share.
import { bindPauseControls } from "../../../src/cloudforest/adapters/board-page.mjs";

import assert from "node:assert/strict";
import { buildAnswerHistory } from "../../../src/cloudforest/adapters/answer-history.mjs";
import {
	bindTableSeats,
	gameData,
} from "../../../src/cloudforest/adapters/game-tables.mjs";
import { loadDecks } from "../../../src/cloudforest/adapters/parts.mjs";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { startBoardViews } from "../../../src/cloudforest/deferred-table.mjs";
import { applyAnswerIndex } from "../../../src/cloudforest/adapters/answer-index.mjs";
import { readSetupAreas } from "../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applySelectedGame,
	hideSetup,
	showSetup,
} from "../../../src/cloudforest/features/setup/managers/setup.mjs";
import { buildSetupDraft } from "../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import {
	bindBoardViews,
	readDeferredGames,
} from "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import {
	bindTableOpening,
	playing,
	playingCards,
	startPlaying,
} from "../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { paintPlayingTable } from "../../../src/cloudforest/features/table/views/playing-table.mjs";
import { applyTableWords } from "../../../src/cloudforest/shared/script-word-book.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";
import { chunks, setup } from "./compose-pages-fixture.mjs";
import {
	buildCheckpointStore,
	makeSeats,
	storeFixture,
} from "./table-fixtures.mjs";

readPageInputs();

export const current = "cloudforest.current-table-key";

export const settingsKey = "cloudforest.settings";

export const answerKey = "cloudforest.answered.one";

export const soundKey = "sound";

export const flashKey = "cloudforest.table-checkpoint.flash";

export const ladderKey = "cloudforest.table-checkpoint.ladder";

const TEST_DECK_SIZE = 100;

const ANSWER_SECONDS = 120;

const DEFAULT_ANSWER_SECONDS = 60;

const TABLE_SEED = 9;

const MAXIMUM_NAME_LENGTH = 14;

const MAXIMUM_SEATS = 4;

const cards = makeDeck(TEST_DECK_SIZE);

export const ids = cards.map((card) => card.id);

const seats = makeSeats(2);

export const BOARD_SIZE = 20;

export const draft = {
	game: "flash",
	seats,
	names: ["Ada", "", "Lin"],
	way: "aloud",
	captionShown: false,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};

export const engine = startBoardGame(flash, { seats: 2, cards }).engine;

export const oneBoardDeck = cards.slice(0, BOARD_SIZE);

export const oneBoardEngine = startBoardGame(flash, {
	cards: oneBoardDeck,
}).engine;

const LADDER_HEIGHT = 5;

export const ladderDraft = {
	game: "ladder",
	seats,
	names: draft.names,
	way: "aloud",
	height: LADDER_HEIGHT,
	captionShown: true,
	areas: ["one"],
	answerSeconds: ANSWER_SECONDS,
};

export const ladderEngine = startBoardGame(ladder, {
	count: LADDER_HEIGHT,
	seats: 2,
	cards,
}).engine;

const exclusive = (operation) => operation();

export const startInputs = { seed: TABLE_SEED, tableId: "first-table", now: 0 };

export const defaults = {
	game: "flash",
	seats: makeSeats(1),
	areas: ["one"],
	way: "aloud",
	answerSeconds: DEFAULT_ANSWER_SECONDS,
	captionShown: true,
};

export const newKeeper = (
	store,
	isCheckpointValid = engine.isCheckpointValid,
) => buildCheckpointStore({ store, exclusive, validate: isCheckpointValid });

export const visit = (
	store = storeFixture(),
	tableEngine = engine,
	tableId = startInputs.tableId,
) => {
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
		paint: () => undefined,
	});
	return { store, keeper, preferences, history, play };
};

export const act = async (play, type, fields = {}) => {
	const action = play
		.actions()
		.find(
			(row) =>
				row.type === type &&
				Object.entries(fields).every(([key, value]) => row[key] === value),
		);
	assert.ok(action, `${type} at ${play.table.phase}`);
	return play.applyPlayAction(action);
};

export const mountTableBoard = (page) => {
	const surface = page.getElementById("table");
	surface.innerHTML = chunks.table.board + chunks.table.cover;
	bindPauseControls(
		surface.querySelector(".heap .lantern"),
		page.getElementById("pause"),
		page.getElementById("lamp"),
	);
	bindTableSeats(surface.querySelectorAll(".seat"));
	applyTableWords(chunks.table.words);
	startBoardViews();
	bindBoardViews({
		readSetupNameSuggestions: () => ["Ada", "Bee", "Cee", "Dee"],
		readSetupAreaNames: () => ({}),
	});
	return surface;
};

export const active = async ({
	test,
	gameId = "flash",
	paint = () => undefined,
	query = "screen=setup&step=game&game=last-card&seed=17",
	names = ["Ada", "Bee", "Cee", "Dee"],
	way,
	drawReady = false,
} = {}) => {
	if (!test) {
		const table = visit();
		await table.play.start(draft);
		if (!table.play.table) throw new Error("the table did not start");
		table.history.saveAnsweredId("one", ids[0]);
		return table;
	}
	const { page, dialog, state, notices } = setup(query, test);
	const surface = mountTableBoard(page);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame(gameId);
	showSetup(2);
	const noop = () => undefined;
	bindTableOpening({
		readDeferredGames,
		applyBackCover: noop,
		clearPreviousView: noop,
		clearTurnLightHold: noop,
		applyPlayingPosition: paint,
		applySetupPrompt: noop,
		readAreaOrder: readSetupAreas,
		readCheckpointStore: () => state.checkpointStore,
		readPreferences: () => state.tableSettingsStore,
		readAnswerHistory: () => state.answerHistory,
		applyPlayHistoryGuard: noop,
		startPlayClock: noop,
	});
	for (const [index, field] of dialog.querySelectorAll(".name-in").entries())
		field.value = names[index] ?? "";
	if (way)
		for (const field of dialog.querySelectorAll('input[name="answers"]'))
			field.checked = field.value === way;
	const selected = { ...buildSetupDraft(gameId, "2"), names };
	await startPlaying(gameId, selected);
	if (!playing.table) throw new Error(JSON.stringify(selected));
	hideSetup(true);
	paintPlayingTable({
		main: page.getElementById("main"),
		table: surface,
		game: gameId,
		hasHand: Boolean(playing.table.rules.game.handSize),
		seatCount: playing.table.seats.length,
	});
	// Prepare a legal forced draw by missing Ladder questions.
	if (drawReady) {
		for (
			let step = 0;
			step < 150 && !playing.actions().some((action) => action.type === "draw");
			step++
		) {
			const actions = playing.actions();
			const accepted = {
				pick: (row) =>
					!playingCards
						.get(playing.table.question.id)
						.right.includes(row.choice),
				mark: (row) => row.outcome === "wrong",
			};
			const action = ["confirm", "next", "play", "pick", "show", "mark"]
				.map((type) =>
					actions
						.filter((row) => row.type === type)
						.find(accepted[type] ?? (() => true)),
				)
				.find(Boolean);
			if (!action) throw new Error(playing.table.phase);
			await playing.applyPlayAction(action);
		}
		if (!playing.actions().some((action) => action.type === "draw"))
			throw new Error("Ladder did not reach a draw");
	}
	return {
		page,
		dialog,
		store: globalThis.window.localStorage,
		keeper: state.checkpointStore,
		preferences: state.tableSettingsStore,
		history: state.answerHistory,
		play: playing,
		notices,
		gameData,
	};
};

export const finish = async (play, check = () => undefined) => {
	for (let turn = 0; !play.table.report && turn < BOARD_SIZE; turn++) {
		await act(play, "choose");
		await act(play, "show");
		await act(play, "mark", { outcome: "right" });
		await act(play, "next");
		check();
	}
	assert.ok(play.table.report, "the longest board finished");
};

export const finished = async (options) => {
	const table = await active(options);
	await finish(table.play);
	return table;
};
