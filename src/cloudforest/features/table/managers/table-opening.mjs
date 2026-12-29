// A live table and an addressed review both draw accepted engine positions.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { findElement, pageDocument } from "../../../adapters/board-page.mjs";
import {
	gameData,
	hasValidSetupPortraits,
	tableSeats,
} from "../../../adapters/game-tables.mjs";
import {
	readVisitState,
	writeCurrentVisit,
} from "../../../adapters/page-history.mjs";
import {
	isPageHidden,
	writePageReload,
} from "../../../adapters/page-lifecycle.mjs";
import { readDeck, loadDecks } from "../../../adapters/parts.mjs";
import { buildRandomTableSeed } from "../../../adapters/table-seed.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../config/checkpoint.mjs";
import { ACTION_RESUME, GAME } from "../../../consts/game-vocabulary.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { readSeatId } from "../adapters/table-elements.mjs";
import { buildTableId, readPlayClock } from "../adapters/table-source.mjs";
import { buildRestoredTableSettings } from "../engine/build-table-opening.mjs";

import { collectGame } from "../engine/games/game-collect.mjs";
import { buildTableEngine } from "../engine/table.mjs";
import { paintRulesAddress } from "../views/table-opening.mjs";
import {
	MissingPreparedTable,
	readOpeningSeed,
	startPlayReview as openPreparedTable,
} from "./prepared-table.mjs";
import { buildPlaySession } from "./play-session.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import { applyTableResources } from "./table-parts.mjs";

const CATCH_UP_TABLE = "forestCatchUpTable";

let readDeferredGames;

let applyBackCover;

let clearPreviousView;

let clearTurnLightHold;

let applyPlayingPosition;

let loadBoardViews;

let startShufflePreview;

let showReviewNotice;

let applyPlayHistoryGuard;

let startPlayClock;

let startAfterRules;

let applySetupPrompt;

let readAreaOrder;

let readCheckpointStore;

let readPreferences;
let buildDealSeed;

let readAnswerHistory;

let takeLostGame;

let startReplacementGame;

let applyAnswerIndex;

export let playing;

export let playingCards;

export let playingGame;

export let collectServices;

export let isTableLost;

export let playDraft;

export let shouldShowCardCaptions;

const buildRestoredTableDraft = (tablePosition, names) => {
	return {
		...buildRestoredTableSettings(tablePosition),
		names,
		captionShown: shouldShowCardCaptions,
	};
};

const buildPlayingSession = (gameId, areas, options = {}) => {
	playingGame =
		gameId === GAME.collect ? collectGame : readDeferredGames()[gameId];
	// Both links leave by the same rules page and resume the same table on return.
	paintRulesAddress(pageDocument, findElement, gameData.rulesPages[gameId]);
	const cards = areas.flatMap((id) => readDeck(id));
	shouldShowCardCaptions =
		options.captionShown ?? gameData.offers[gameId].captionShown;
	isTableLost = false;
	applyBackCover(null);
	playingCards = new Map(cards.map((card) => [card.id, card]));
	collectServices =
		gameId === GAME.collect
			? new Map(
					cards
						.filter((card) => card.hasServiceIcon)
						.map((card) => [card.service, card.page]),
				)
			: null;
	const engine = buildTableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: readAreaOrder(),
		game: playingGame,
		rule: gameData.offers[gameId],
		shared: gameData.shared,
		seeded: buildSeededRandom,
		fingerprint: gameData.fingerprint,
	});
	const keeper = options.keeper ?? readCheckpointStore();
	clearPreviousView();
	clearTurnLightHold();
	playing = buildPlaySession({
		engine,
		keeper,
		preferences: options.keeper ? undefined : readPreferences(),
		answerHistory: options.keeper ? undefined : readAnswerHistory(),
		areaOf: (id) => playingCards.get(id).area,
		now: readPlayClock,
		opening: () => ({
			seed:
				/** @type {ImportMeta & {reviewAddresses?:boolean}} */ (import.meta)
					.reviewAddresses === false
					? buildDealSeed()
					: readOpeningSeed(buildDealSeed),
			tableId: buildTableId(),
		}),
		paint: applyPlayingPosition,
		...options,
	});
	return engine;
};

const applyPositionCheckpoint = async (head) => {
	const gameId = head.game;
	const areas = readAreaOrder().filter((id) => head.areas.includes(id));
	await Promise.all([
		applyAnswerIndex(),
		loadDecks(areas),
		applyTableResources(gameId),
		loadBoardViews(),
	]);
	const priorSetup = readPreferences().readSettingsForTable(head.tableId);
	const engine = buildPlayingSession(gameId, areas, {
		captionShown: priorSetup?.captionShown,
	});
	const restored = await playing.applyPlayCheckpoint(
		engine.isCheckpointValid,
		head,
	);
	if (restored.table) {
		const tablePosition = restored.table;
		playDraft = buildRestoredTableDraft(
			tablePosition,
			readPreferences().read().names,
		);
		applyPlayHistoryGuard();
		startPlayClock();
		await startAfterRules();
	}
	return restored;
};

const clearPreferences = () => readPreferences().clearTableSettings();

export const bindTableOpening = ({
	readDeferredGames: readDeferredGamesInput,
	applyBackCover: applyBackCoverInput,
	clearPreviousView: clearPreviousViewInput,
	clearTurnLightHold: clearTurnLightHoldInput,
	applyPlayingPosition: applyPlayingPositionInput,
	loadBoardViews: loadBoardViewsInput,
	startShufflePreview: startShufflePreviewInput,
	showReviewNotice: showReviewNoticeInput,
	applyPlayHistoryGuard: applyPlayHistoryGuardInput,
	startPlayClock: startPlayClockInput,
	startAfterRules: startAfterRulesInput,
	applySetupPrompt: applySetupPromptInput,
	readAreaOrder: readAreaOrderInput,
	readCheckpointStore: readCheckpointStoreInput,
	readPreferences: readPreferencesInput,
	buildDealSeed: buildDealSeedInput = buildRandomTableSeed,
	readAnswerHistory: readAnswerHistoryInput,
	takeLostGame: takeLostGameInput,
	startReplacementGame: startReplacementGameInput,
	applyAnswerIndex: applyAnswerIndexInput,
}) => {
	readDeferredGames = readDeferredGamesInput;
	applyBackCover = applyBackCoverInput;
	clearPreviousView = clearPreviousViewInput;
	clearTurnLightHold = clearTurnLightHoldInput;
	applyPlayingPosition = applyPlayingPositionInput;
	loadBoardViews = loadBoardViewsInput;
	startShufflePreview = startShufflePreviewInput;
	showReviewNotice = showReviewNoticeInput;
	applyPlayHistoryGuard = applyPlayHistoryGuardInput;
	startPlayClock = startPlayClockInput;
	startAfterRules = startAfterRulesInput;
	applySetupPrompt = applySetupPromptInput;
	readAreaOrder = readAreaOrderInput;
	readCheckpointStore = readCheckpointStoreInput;
	readPreferences = readPreferencesInput;
	buildDealSeed = buildDealSeedInput;
	readAnswerHistory = readAnswerHistoryInput;
	takeLostGame = takeLostGameInput;
	startReplacementGame = startReplacementGameInput;
	applyAnswerIndex = applyAnswerIndexInput;
};

export const findPlaySeat = (id) => {
	return tableSeats.find((element) => readSeatId(element) === id);
};

export const readPlayName = (id) => {
	return buildBoardNames(playing.table)[id];
};

export const startPlayReview = async (gameId, releaseReview) => {
	try {
		return await openPreparedTable({
			gameId,
			applyTableResources,
			loadBoardViews,
			buildPlayingSession(...inputs) {
				buildPlayingSession(...inputs);
				return playing;
			},
			startPlayClock,
			applyPlayingPosition,
			applyBackCover,
			applyDraft(position) {
				playDraft = buildRestoredTableDraft(
					position,
					position.seats.map((row) => position.playerNames[row.id] ?? ""),
				);
			},
			startShufflePreview,
			showReviewNotice,
		});
	} catch (error) {
		if (releaseReview && error instanceof MissingPreparedTable) {
			releaseReview(error.message);
			return true;
		}
		throw error;
	}
};

export const startPlaying = async (gameId, draft) => {
	buildPlayingSession(gameId, draft.areas, {
		captionShown: draft.captionShown,
	});
	if (!hasValidSetupPortraits(draft.seats)) {
		applySetupPrompt("setup.blocked", formatWord("setup.portraitTaken"));
		return;
	}
	await playing.start(draft);
	if (!playing.table || isTableLost) return;
	playDraft = draft;
	applyPlayHistoryGuard();
	startPlayClock();
};

export const writeCatchUpReload = () => {
	writeCurrentVisit({
		...readVisitState(),
		[CATCH_UP_TABLE]: playing.table.tableId,
	});
	writePageReload();
};

const takeCatchUpTable = () => {
	const state = readVisitState();
	if (!Object.hasOwn(state ?? {}, CATCH_UP_TABLE)) return;
	// A later visit must pause as usual, including after a failed recovery.
	const { [CATCH_UP_TABLE]: tableId, ...rest } = state;
	writeCurrentVisit(rest);
	return tableId;
};

const applyCatchUpResume = async (tableId) => {
	if (tableId !== playing.table.tableId || isPageHidden(pageDocument)) return;
	const resume = playing.actions().find(({ type }) => type === ACTION_RESUME);
	if (resume) await playing.applyPlayAction(resume);
};

export const applyPlayingCheckpointRecovery = async () => {
	const catchUpTableId = takeCatchUpTable();
	while (true) {
		const checkpoints = readCheckpointStore();
		const head = await checkpoints.readCurrentCheckpoint();
		if (head) {
			const restored = await applyPositionCheckpoint(head);
			if (restored.changed) continue;
			if (restored.table) {
				await applyCatchUpResume(catchUpTableId);
				return true;
			}
		} else {
			const result = await checkpoints.loadPlayCheckpoint(() => false, null);
			if (result.changed) continue;
		}
		const home = await checkpoints.clearTableCheckpoint(null, clearPreferences);
		if (!home.events.length) {
			const game = takeLostGame();
			if (!game) return false;
			await startReplacementGame(game);
			return true;
		}
	}
};

export const applyLostTable = () => {
	isTableLost = true;
};
