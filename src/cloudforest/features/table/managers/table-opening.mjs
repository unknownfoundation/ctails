// A live table and an addressed review both draw accepted engine positions.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { readPackedJson } from "../../../../shared/adapters/packed-json.mjs";
import {
	address,
	findElement,
	main,
	pageDocument,
	parameterNames,
	table,
} from "../../../adapters/board-page.mjs";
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
	schedulePageTask,
	writePageReload,
} from "../../../adapters/page-lifecycle.mjs";
import { readDeck, loadDecks, loadPart } from "../../../adapters/parts.mjs";
import { buildRandomTableSeed } from "../../../adapters/table-seed.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../config/checkpoint.mjs";
import {
	ACTION_RESUME,
	COVER_BACK,
	COVER_SLEPT,
	CRITTER_HEDGEHOG,
	CRITTER_MUSHROOM,
	CRITTER_OWL,
	GAME,
	VERDICT_LATE,
} from "../../../consts/game-vocabulary.mjs";
import { REVIEW_PART_PREFIX } from "../../../consts/resource-addresses.mjs";
import { findSeatRange } from "../../../engine/offer.mjs";
import { listSeatIds } from "../../../engine/table-seats.mjs";
import { paintTableSeatCount } from "../../../shared/page-screen.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { readTableCritter } from "../adapters/critter-controls.mjs";
import { readSeatId } from "../adapters/table-elements.mjs";
import { buildTableId, readPlayClock } from "../adapters/table-source.mjs";
import { buildRestoredTableSettings } from "../engine/build-table-opening.mjs";
import { TABLE_SEED_RANGE } from "../engine/deck/random-draws.mjs";
import { collectGame } from "../engine/games/game-collect.mjs";
import { buildTableEngine } from "../engine/table.mjs";
import { paintRulesAddress } from "../views/table-opening.mjs";
import { startCritterPress } from "./critter-motion.mjs";
import { buildPlaySession } from "./play-session.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import { applyTableResources } from "./table-parts.mjs";

const reviewSeedPattern = /^\d+$/;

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
		opening: () => {
			const reviewSeed = address.get(parameterNames.seed);
			const seed = Number(reviewSeed);
			return {
				seed:
					reviewSeedPattern.test(reviewSeed ?? "") &&
					Number.isInteger(seed) &&
					seed >= 0 &&
					seed < TABLE_SEED_RANGE
						? seed
						: buildDealSeed(),
				tableId: buildTableId(),
			};
		},
		paint: applyPlayingPosition,
		...options,
	});
	return engine;
};

const findAddressedReview = (group, gameId) => {
	const parameters = new URLSearchParams(address);
	parameters.delete(parameterNames.at);
	const turn = parameters.get(parameterNames.turn);
	if (
		turn !== null &&
		!listSeatIds(findSeatRange(gameData.offers[gameId].seats).maximum).includes(
			turn,
		)
	)
		parameters.delete(parameterNames.turn);
	if (parameters.get(parameterNames.state) !== VERDICT_LATE)
		parameters.delete(parameterNames.card);
	const reviewKeys = new Set(Object.values(parameterNames));
	for (const key of new Set(parameters.keys()))
		if (!reviewKeys.has(key)) parameters.delete(key);
	for (const key of [
		parameterNames.sound,
		parameterNames.notice,
		parameterNames.dialog,
		parameterNames.ceremony,
	])
		parameters.delete(key);
	if (
		parameters.get(parameterNames.game) === GAME.lastCard &&
		!parameters.has(parameterNames.outcome)
	)
		parameters.delete(parameterNames.game);
	parameters.sort();
	const entry = Object.entries(group.positions).find(([query]) => {
		const keys = new URLSearchParams(query);
		keys.sort();
		return keys.toString() === parameters.toString();
	});
	if (!entry) return null;
	const tablePosition = structuredClone(
		Object.fromEntries(
			Object.entries(entry[1]).map(([key, i]) => [key, group.fields[key][i]]),
		),
	);
	return { parameters, tablePosition };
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

export const startPlayReview = async (gameId) => {
	if (address.has(parameterNames.end) !== address.has(parameterNames.outcome))
		return false;
	const data = await loadPart(REVIEW_PART_PREFIX + gameId);
	const group = typeof data === "string" ? await readPackedJson(data) : data;
	const position = findAddressedReview(group, gameId);
	if (!position) return false;
	const { parameters, tablePosition } = position;
	await Promise.all([
		applyTableResources(tablePosition.game),
		loadDecks(tablePosition.areas),
		loadBoardViews(),
	]);
	const keeper = {
		loadPlayCheckpoint: () => ({ table: tablePosition, events: [] }),
		saveCheckpointTransition: (_expectedPosition, applyMove) => applyMove(),
		saveOpeningCheckpoint: ({ start }) => start(),
		clearTableCheckpoint: () => undefined,
	};
	// Showing the question also reads the clock. Only the first accepted move can release it.
	let firstMoveAt;
	const initialTime = tablePosition.runningSince ?? 0;
	buildPlayingSession(tablePosition.game, tablePosition.areas, {
		keeper,
		now: () =>
			firstMoveAt === undefined
				? initialTime
				: initialTime + readPlayClock() - firstMoveAt,
		paint(current, events, action) {
			if (action && firstMoveAt === undefined) {
				firstMoveAt = readPlayClock();
				startPlayClock();
			}
			return applyPlayingPosition(current, events, action);
		},
	});
	const reviewState = parameters.get(parameterNames.state);
	if ([COVER_BACK, COVER_SLEPT].includes(reviewState))
		applyBackCover(reviewState);
	playDraft = buildRestoredTableDraft(
		tablePosition,
		tablePosition.seats.map((row) => tablePosition.playerNames[row.id] ?? ""),
	);
	paintTableSeatCount(main, table, tablePosition.seats.length);
	await playing.applyPlayCheckpoint();
	if (reviewState === "shuffle")
		startShufflePreview(Number(address.get(parameterNames.at) ?? 0));
	if (!tablePosition.report) {
		const critter = address.get(parameterNames.critter);
		if ([CRITTER_OWL, CRITTER_HEDGEHOG, CRITTER_MUSHROOM].includes(critter))
			schedulePageTask(
				() => startCritterPress(readTableCritter(table, findElement, critter)),
				readMilliseconds("--hold-short"),
			);
	}
	showReviewNotice();
	return true;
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
