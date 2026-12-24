// A live table and an addressed review both draw accepted engine positions.
import { seats, gameData, ANIMALS } from "../../../game-tables.mjs";
import { nameOf } from "./seats.mjs";
import { answerSecondsOf, createTableEngine } from "../engine/table.mjs";
import {
	$,
	pageDocument,
	address,
	PARAM,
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
} from "../../../consts/game-vocabulary.mjs";
import { collectGame } from "../engine/games/game-collect.mjs";
import { decks, part, loadDecks } from "../../../adapters/parts.mjs";
import { loadTable } from "./table-parts.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { playSession } from "./play-session.mjs";
import { poke } from "./creature-motion.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	paintOpeningSeats,
	paintRulesAddress,
	readTableCreature,
} from "../views/table-opening.mjs";
import {
	newTableId,
	randomTableSeed,
	readPlayClock,
} from "../adapters/table-source.mjs";

let readScheduledGames;
let rememberBoardDetail;
let rememberBackCover;
let resetPreviousView;
let releaseTurnLight;
let paintPlaying;
let loadBoardViews;
let readBoardDetail;
let previewShuffle;
let later;
let showReviewNotice;
let guardPlayHistory;
let armPlayClock;
let resumeAfterRules;
let paintSetupPrompt;
let readAreaOrder;
let readCheckpointStore;
let readPreferences;
let readAnswerHistory;
let readPackedJson;
let takeLostGame;
let replaceLostGame;
let loadAnswerIndex;

export function connectTableOpening({
	readScheduledGames: readScheduledGamesInput,
	rememberBoardDetail: rememberBoardDetailInput,
	rememberBackCover: rememberBackCoverInput,
	resetPreviousView: resetPreviousViewInput,
	releaseTurnLight: releaseTurnLightInput,
	paintPlaying: paintPlayingInput,
	loadBoardViews: loadBoardViewsInput,
	readBoardDetail: readBoardDetailInput,
	previewShuffle: previewShuffleInput,
	later: laterInput,
	showReviewNotice: showReviewNoticeInput,
	guardPlayHistory: guardPlayHistoryInput,
	armPlayClock: armPlayClockInput,
	resumeAfterRules: resumeAfterRulesInput,
	paintSetupPrompt: paintSetupPromptInput,
	readAreaOrder: areaOrder,
	readCheckpointStore: checkpointStore,
	readPreferences: readTablePreferences,
	readAnswerHistory: answerHistory,
	readPackedJson: unpackReview,
	takeLostGame: readLostGame,
	replaceLostGame: restoreLostGame,
	loadAnswerIndex: readAnswerIndex,
}) {
	readScheduledGames = readScheduledGamesInput;
	rememberBoardDetail = rememberBoardDetailInput;
	rememberBackCover = rememberBackCoverInput;
	resetPreviousView = resetPreviousViewInput;
	releaseTurnLight = releaseTurnLightInput;
	paintPlaying = paintPlayingInput;
	loadBoardViews = loadBoardViewsInput;
	readBoardDetail = readBoardDetailInput;
	previewShuffle = previewShuffleInput;
	later = laterInput;
	showReviewNotice = showReviewNoticeInput;
	guardPlayHistory = guardPlayHistoryInput;
	armPlayClock = armPlayClockInput;
	resumeAfterRules = resumeAfterRulesInput;
	paintSetupPrompt = paintSetupPromptInput;
	readAreaOrder = areaOrder;
	readCheckpointStore = checkpointStore;
	readPreferences = readTablePreferences;
	readAnswerHistory = answerHistory;
	readPackedJson = unpackReview;
	takeLostGame = readLostGame;
	replaceLostGame = restoreLostGame;
	loadAnswerIndex = readAnswerIndex;
}

export let playing;
export let playingCards;
export let playingGame;
export let collectServices;
export let lostTable;
export let playDraft;
export let showCardCaptions;
export let reviewing;

export function playSeat(id) {
	return seats.find((el) => readSeatId(el) === id);
}
export function playName(id) {
	return nameOf(playSeat(id));
}
export function validSetupPortraits(rows) {
	return hasValidSeatPortraits(rows, ANIMALS);
}
export async function openPlayReview(gameId) {
	if (address.has(PARAM.end) !== address.has(PARAM.outcome)) return false;
	const data = await part("review-" + gameId);
	const group = typeof data === "string" ? await readPackedJson(data) : data;
	const position = findAddressedReview(group);
	if (!position) return false;
	const { entry, params, t } = position;
	await Promise.all([loadTable(t.game), loadDecks(t.areas), loadBoardViews()]);
	const keeper = {
		restore: () => ({ table: t, events: [] }),
		commit: (_, applyMove) => applyMove(),
		start: (engine, draft, input) => engine.start(draft, input),
	};
	// A review clock stands at the printed instant until somebody acts on the table.
	let origin = null;
	const reviewNow = () => {
		if (origin === null) origin = readPlayClock();
		return (t.runningSince ?? 0) + readPlayClock() - origin;
	};
	const engine = makePlaying(t.game, t.areas, { keeper, now: reviewNow });
	rememberBoardDetail({ state: params.get(PARAM.state) });
	if (["back", COVER_SLEPT].includes(readBoardDetail().state))
		rememberBackCover(readBoardDetail().state);
	if (!t.report && !engine.validate(t))
		throw new Error("Invalid review " + entry[0]);
	playDraft = restoreTableDraft(
		t,
		t.seats.map((row) => t.playerNames[row.id] ?? ""),
	);
	paintOpeningSeats(main, table, String(t.seats.length));
	await playing.restore();
	if (readBoardDetail().state === "shuffle")
		previewShuffle(Number(address.get(PARAM.at) ?? 0));
	if (!t.report) {
		const critter = address.get(PARAM.critter);
		if (["owl", CREATURE_HEDGEHOG, CREATURE_MUSHROOM].includes(critter))
			later(
				() => poke(readTableCreature(table, $, critter)),
				readMilliseconds("--hold-short"),
			);
	}
	showReviewNotice();
	return true;
}
export async function startPlaying(g, draft) {
	makePlaying(g, draft.areas, { captionShown: draft.captionShown });
	if (!validSetupPortraits(draft.seats)) {
		paintSetupPrompt("setup.blocked", word("setup.portraitTaken"));
		return;
	}
	await playing.start(draft);
	if (!playing.table || lostTable) return;
	playDraft = draft;
	guardPlayHistory();
	armPlayClock();
}
export async function restorePlaying() {
	while (true) {
		const checkpoints = readCheckpointStore();
		const head = checkpoints.peek();
		if (head) {
			const restored = await restorePosition(head);
			if (restored.changed) continue;
			if (restored.table) return true;
		} else {
			const result = await checkpoints.restore(() => false, null);
			if (result.changed) continue;
		}
		const home = await checkpoints.home(null, () => readPreferences().reset());
		if (!home.events.length) {
			const game = takeLostGame();
			if (!game) return false;
			await replaceLostGame(game);
			return true;
		}
	}
}

export function markTableLost() {
	lostTable = true;
}

function tableChoices(t) {
	const rule = t.rules.game;
	return {
		...(rule.deckChoices && { decks: rule.deckRebuildLimit }),
		...(t.game === GAME.collect && { services: rule.fixedListEntries }),
	};
}

function restoreTableDraft(t, names) {
	return {
		game: t.game,
		seats: t.seats,
		names,
		height: t.height,
		captionShown: showCardCaptions,
		way: t.way,
		areas: t.areas,
		answerSeconds: answerSecondsOf(t.answerMs),
		...tableChoices(t),
	};
}

function makePlaying(g, areas, options = {}) {
	playingGame = g === GAME.collect ? collectGame : readScheduledGames()[g];
	// Both links leave by the same rules page and resume the same table on return.
	paintRulesAddress(pageDocument, $, gameData.rulesPages[g]);
	const cards = areas.flatMap((id) => decks.get(id));
	reviewing = !!options.keeper;
	showCardCaptions = options.captionShown ?? gameData.offers[g].captionShown;
	lostTable = false;
	rememberBoardDetail({});
	rememberBackCover(null);
	playingCards = new Map(cards.map((card) => [card.id, card]));
	collectServices =
		g === GAME.collect
			? new Map(
					cards
						.filter((card) => card.hasServiceIcon)
						.map((card) => [card.service, card.page]),
				)
			: null;
	const engine = createTableEngine({
		cards,
		areaOrder: readAreaOrder(),
		game: playingGame,
		rule: gameData.offers[g],
		shared: gameData.shared,
		seeded: buildSeededRandom,
		fingerprint: gameData.fingerprint,
	});
	const keeper = options.keeper ?? readCheckpointStore();
	resetPreviousView();
	releaseTurnLight();
	playing = playSession({
		engine,
		keeper,
		preferences: options.keeper ? undefined : readPreferences(),
		history: options.keeper ? undefined : readAnswerHistory(),
		areaOf: (id) => playingCards.get(id).area,
		now: readPlayClock,
		opening: () => {
			const reviewSeed = address.get(PARAM.seed);
			const seed = Number(reviewSeed);
			return {
				seed:
					/^\d+$/.test(reviewSeed ?? "") && seed === seed >>> 0
						? seed
						: randomTableSeed(),
				tableId: newTableId(),
			};
		},
		paint: paintPlaying,
		...options,
	});
	return engine;
}

function findAddressedReview(group) {
	const params = new URLSearchParams(address);
	params.delete(PARAM.at);
	if (params.get(PARAM.state) !== VERDICT_LATE) params.delete(PARAM.card);
	const reviewKeys = new Set(Object.values(PARAM));
	for (const key of new Set(params.keys()))
		if (!reviewKeys.has(key)) params.delete(key);
	for (const key of [PARAM.sound, PARAM.notice, PARAM.dialog, PARAM.ceremony])
		params.delete(key);
	if (params.get(PARAM.game) === GAME.lastCard && !params.has(PARAM.outcome))
		params.delete(PARAM.game);
	params.sort();
	const entry = Object.entries(group.positions).find(([query]) => {
		const keys = new URLSearchParams(query);
		keys.sort();
		return keys.toString() === params.toString();
	});
	if (!entry) return null;
	const t = structuredClone(
		Object.fromEntries(
			Object.entries(entry[1]).map(([key, i]) => [key, group.fields[key][i]]),
		),
	);
	return { entry, params, t };
}

async function restorePosition(head) {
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
	const priorSetup = readPreferences().forTable(head.tableId);
	const engine = makePlaying(gameId, areas, {
		captionShown: priorSetup?.captionShown,
	});
	const restored = await playing.restore(engine.validate, head);
	if (restored.table) {
		const t = restored.table;
		playDraft = restoreTableDraft(t, readPreferences().read().names);
		guardPlayHistory();
		armPlayClock();
		await resumeAfterRules();
	}
	return restored;
}
