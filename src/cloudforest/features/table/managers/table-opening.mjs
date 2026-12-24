// A live table and an addressed review both draw accepted engine positions.
import { tableSeats, gameData, animals } from "../../../game-tables.mjs";
import { readNameOf } from "./seats.mjs";
import { answerSecondsOf, buildTableEngine } from "../engine/table.mjs";
import {
	findElement,
	pageDocument,
	address,
	parameterNames,
	table,
	main,
} from "../../../board-page.mjs";
import { hasValidSeatPortraits } from "../../../engine/table-seats.mjs";
import {
	VERDICT_LATE,
	COVER_SLEPT,
	CREATURE_HEDGEHOG,
	CREATURE_MUSHROOM,
	GAME,
	CREATURE_OWL,
} from "../../../consts/game-vocabulary.mjs";
import { collectGame } from "../engine/games/game-collect.mjs";
import { decks, loadPart, loadDecks } from "../../../adapters/parts.mjs";
import { loadTable } from "./table-parts.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { buildPlaySession } from "./play-session.mjs";
import { startCreaturePress } from "./creature-motion.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	paintOpeningSeats,
	paintRulesAddress,
	readTableCreature,
} from "../views/table-opening.mjs";
import {
	buildTableId,
	buildRandomTableSeed,
	readPlayClock,
} from "../adapters/table-source.mjs";

const reviewSeedPattern = /^\d+$/;

let readScheduledGames;
let applyBoardDetail;
let applyBackCover;
let clearPreviousView;
let clearTurnLightHold;
let applyPlayingPosition;
let loadBoardViews;
let readBoardDetail;
let paintShufflePreview;
let scheduleMotionTask;
let showReviewNotice;
let applyPlayHistoryGuard;
let startPlayClock;
let startAfterRules;
let paintSetupPrompt;
let readAreaOrder;
let readCheckpointStore;
let readPreferences;
let readAnswerHistory;
let readPackedJson;
let takeLostGame;
let startReplacementGame;
let loadAnswerIndex;

export function bindTableOpening({
	readScheduledGames: readScheduledGamesInput,
	applyBoardDetail: rememberBoardDetailInput,
	applyBackCover: rememberBackCoverInput,
	clearPreviousView: resetPreviousViewInput,
	clearTurnLightHold: releaseTurnLightInput,
	applyPlayingPosition: applyPlayingPositionInput,
	loadBoardViews: loadBoardViewsInput,
	readBoardDetail: readBoardDetailInput,
	paintShufflePreview: previewShuffleInput,
	scheduleMotionTask: laterInput,
	showReviewNotice: showReviewNoticeInput,
	applyPlayHistoryGuard: guardPlayHistoryInput,
	startPlayClock: armPlayClockInput,
	startAfterRules: resumeAfterRulesInput,
	paintSetupPrompt: paintSetupPromptInput,
	readAreaOrder: areaOrder,
	readCheckpointStore: checkpointStore,
	readPreferences: readTablePreferences,
	readAnswerHistory: answerHistory,
	readPackedJson: unpackReview,
	takeLostGame: readLostGame,
	startReplacementGame: restoreLostGame,
	loadAnswerIndex: readAnswerIndex,
}) {
	readScheduledGames = readScheduledGamesInput;
	applyBoardDetail = rememberBoardDetailInput;
	applyBackCover = rememberBackCoverInput;
	clearPreviousView = resetPreviousViewInput;
	clearTurnLightHold = releaseTurnLightInput;
	applyPlayingPosition = applyPlayingPositionInput;
	loadBoardViews = loadBoardViewsInput;
	readBoardDetail = readBoardDetailInput;
	paintShufflePreview = previewShuffleInput;
	scheduleMotionTask = laterInput;
	showReviewNotice = showReviewNoticeInput;
	applyPlayHistoryGuard = guardPlayHistoryInput;
	startPlayClock = armPlayClockInput;
	startAfterRules = resumeAfterRulesInput;
	paintSetupPrompt = paintSetupPromptInput;
	readAreaOrder = areaOrder;
	readCheckpointStore = checkpointStore;
	readPreferences = readTablePreferences;
	readAnswerHistory = answerHistory;
	readPackedJson = unpackReview;
	takeLostGame = readLostGame;
	startReplacementGame = restoreLostGame;
	loadAnswerIndex = readAnswerIndex;
}

export let playing;
export let playingCards;
export let playingGame;
export let collectServices;
export let isTableLost;
export let playDraft;
export let showCardCaptions;
export let reviewing;

export function findPlaySeat(id) {
	return tableSeats.find((element) => readSeatId(element) === id);
}
export function readPlayName(id) {
	return readNameOf(findPlaySeat(id));
}
export function hasValidSetupPortraits(rows) {
	return hasValidSeatPortraits(rows, animals);
}
export async function startPlayReview(gameId) {
	if (address.has(parameterNames.end) !== address.has(parameterNames.outcome))
		return false;
	const data = await loadPart(`review-${gameId}`);
	const group = typeof data === "string" ? await readPackedJson(data) : data;
	const position = findAddressedReview(group);
	if (!position) return false;
	const { entry, parameters, tablePosition } = position;
	await Promise.all([
		loadTable(tablePosition.game),
		loadDecks(tablePosition.areas),
		loadBoardViews(),
	]);
	const keeper = {
		loadPlayCheckpoint: () => ({ table: tablePosition, events: [] }),
		saveCheckpointTransition: (_expectedPosition, applyMove) => applyMove(),
		start: ({ engine: openingEngine, draft, inputs }) =>
			openingEngine.start(draft, inputs),
	};
	// A review clock stands at the printed instant until somebody acts on the table.
	let origin = null;
	const readReviewNow = () => {
		if (origin === null) origin = readPlayClock();
		return (tablePosition.runningSince ?? 0) + readPlayClock() - origin;
	};
	const engine = buildPlayingSession(tablePosition.game, tablePosition.areas, {
		keeper,
		now: readReviewNow,
	});
	applyBoardDetail({ state: parameters.get(parameterNames.state) });
	if (["back", COVER_SLEPT].includes(readBoardDetail().state))
		applyBackCover(readBoardDetail().state);
	if (!(tablePosition.report || engine.isCheckpointValid(tablePosition)))
		throw new Error(`Invalid review ${entry[0]}`);
	playDraft = buildRestoredTableDraft(
		tablePosition,
		tablePosition.seats.map((row) => tablePosition.playerNames[row.id] ?? ""),
	);
	paintOpeningSeats(main, table, String(tablePosition.seats.length));
	await playing.loadPlayCheckpoint();
	if (readBoardDetail().state === "shuffle")
		paintShufflePreview(Number(address.get(parameterNames.at) ?? 0));
	if (!tablePosition.report) {
		const creature = address.get(parameterNames.critter);
		if ([CREATURE_OWL, CREATURE_HEDGEHOG, CREATURE_MUSHROOM].includes(creature))
			scheduleMotionTask(
				() =>
					startCreaturePress(readTableCreature(table, findElement, creature)),
				readMilliseconds("--hold-short"),
			);
	}
	showReviewNotice();
	return true;
}
export async function startPlaying(gameId, draft) {
	buildPlayingSession(gameId, draft.areas, {
		captionShown: draft.captionShown,
	});
	if (!hasValidSetupPortraits(draft.seats)) {
		paintSetupPrompt("setup.blocked", formatWord("setup.portraitTaken"));
		return;
	}
	await playing.start(draft);
	if (!playing.table || isTableLost) return;
	playDraft = draft;
	applyPlayHistoryGuard();
	startPlayClock();
}
export async function loadPlayingCheckpoint() {
	const clearPreferences = () => readPreferences().clearTableSettings();
	while (true) {
		const checkpoints = readCheckpointStore();
		const head = await checkpoints.readCurrentCheckpoint();
		if (head) {
			const restored = await loadPositionCheckpoint(head);
			if (restored.changed) continue;
			if (restored.table) return true;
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
}

export function applyLostTable() {
	isTableLost = true;
}

function buildTableChoices(tablePosition) {
	const rule = tablePosition.rules.game;
	return {
		...(rule.deckChoices && { decks: rule.deckRebuildLimit }),
		...(tablePosition.game === GAME.collect && {
			services: rule.fixedListEntries,
		}),
	};
}

function buildRestoredTableDraft(tablePosition, names) {
	return {
		game: tablePosition.game,
		seats: tablePosition.seats,
		names,
		height: tablePosition.height,
		captionShown: showCardCaptions,
		way: tablePosition.way,
		areas: tablePosition.areas,
		answerSeconds: answerSecondsOf(tablePosition.answerMs),
		...buildTableChoices(tablePosition),
	};
}

function buildPlayingSession(gameId, areas, options = {}) {
	playingGame =
		gameId === GAME.collect ? collectGame : readScheduledGames()[gameId];
	// Both links leave by the same rules page and resume the same table on return.
	paintRulesAddress(pageDocument, findElement, gameData.rulesPages[gameId]);
	const cards = areas.flatMap((id) => decks.get(id));
	reviewing = Boolean(options.keeper);
	showCardCaptions =
		options.captionShown ?? gameData.offers[gameId].captionShown;
	isTableLost = false;
	applyBoardDetail({});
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
					reviewSeedPattern.test(reviewSeed ?? "") && seed === seed >>> 0
						? seed
						: buildRandomTableSeed(),
				tableId: buildTableId(),
			};
		},
		paint: applyPlayingPosition,
		...options,
	});
	return engine;
}

function findAddressedReview(group) {
	const parameters = new URLSearchParams(address);
	parameters.delete(parameterNames.at);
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
	return { entry, parameters, tablePosition };
}

async function loadPositionCheckpoint(head) {
	const gameId = head.game;
	const areas = readAreaOrder().filter(
		(id) => Array.isArray(head?.areas) && head.areas.includes(id),
	);
	await Promise.all([
		loadAnswerIndex(),
		loadDecks(areas),
		loadTable(gameId),
		loadBoardViews(),
	]);
	const priorSetup = readPreferences().readSettingsForTable(head.tableId);
	const engine = buildPlayingSession(gameId, areas, {
		captionShown: priorSetup?.captionShown,
	});
	const restored = await playing.loadPlayCheckpoint(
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
}
