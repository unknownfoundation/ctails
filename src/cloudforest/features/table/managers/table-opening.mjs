// A live table and an addressed review both draw accepted engine positions.
import { seats, gameData, ANIMALS } from "../../../game-tables.mjs";
import { nameOf } from "./seats.mjs";
import { GAME, GAME_LAST_CARD } from "../../../engine/offer.mjs";
import { answerSecondsOf, createTableEngine } from "../../../engine/table.mjs";
import {
	$$,
	$,
	pageDocument,
	address,
	PARAM,
	table,
	main,
} from "../../../board-page.mjs";
import {
	PLAYER_ROWS,
	DRAW_ANIMAL_IMAGE,
	NAME_INPUT,
	CAPTION_SWITCH,
	RULES_OPEN,
	PAUSE_RULES,
} from "../../../consts/table-markup.mjs";
import {
	setupDialogElement,
	cappedSeatName,
	waySaid,
	setupDecks,
	setupSeconds,
	paintSetupPrompt,
} from "../../setup/managers/setup.mjs";
import { seatsForTable } from "../../../engine/table-seats.mjs";
import {
	ANSWERS_ALOUD,
	STATE_LATE,
	COVER_SLEPT,
	CREATURE_HEDGEHOG,
	CREATURE_MUSHROOM,
} from "../../../engine/game-vocabulary.mjs";
import {
	lengthChoice,
	selectedAreas,
	populatedAreas,
	checkpoints,
	preferences,
	history,
	readPackedJson,
	takeLostGame,
	replaceLostGame,
	loadAnswerIndex,
} from "../../setup/managers/areas.mjs";
import { collectGame } from "../../../engine/games/game-collect.mjs";
import { decks, part, loadDecks } from "../../../adapters/parts.mjs";
import { loadTable } from "./table-parts.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { playSession } from "./play-session.mjs";
import { poke } from "./creature-motion.mjs";
import { readMilliseconds } from "./token-reads.mjs";
import { word } from "../../../adapters/script-words.mjs";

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
}

export let playing;
export let playingCards;
export let playingGame;
export let collectServices;
export let lostTable;
export const STORAGE_EVENT = "storage";
export let playDraft;
export let showCardCaptions;
export let reviewing;

export function playSeat(id) {
	return seats.find((el) => el.dataset.p === id);
}
export function playName(id) {
	return nameOf(playSeat(id));
}
export function engineDraft(settings, nameAtSeat) {
	const players = [];
	for (const seat of settings.seats) {
		seat.slots.forEach((slot, index) => {
			players[slot] = {
				name: nameAtSeat(seat.id, slot),
				animal: seat.animals[index],
			};
		});
	}
	return { ...settings, players };
}
export function setupPosition(g, value) {
	const rows = $$(PLAYER_ROWS, setupDialogElement);
	const count = Number(value);
	const animals = rows
		.slice(0, count)
		.map((row) => $(DRAW_ANIMAL_IMAGE, row).dataset.animal);
	const seats = seatsForTable(count, animals);
	const names = rows.map((row) => cappedSeatName($(NAME_INPUT, row).value));
	const settings = {
		game: g,
		seats,
		names,
		way: waySaid() ? ANSWERS_ALOUD : gameData.offers[g].ways[0],
		...(gameData.offers[g].captionShown !== undefined && {
			captionShown: $(CAPTION_SWITCH, setupDialogElement).checked,
		}),
		...(g === GAME.ladder && { height: lengthChoice?.value }),
		...(g === GAME.collect && { services: lengthChoice?.value }),
		...(gameData.offers[g].deckChoices && { decks: setupDecks() }),
		areas: selectedAreas(),
		answerSeconds: setupSeconds(),
	};
	return engineDraft(
		settings,
		(_, slot) => names[slot] || $(NAME_INPUT, rows[slot]).placeholder,
	);
}
export function validSetupPortraits(rows) {
	const portraits = rows.flatMap((row) => row.animals);
	return (
		new Set(portraits).size === portraits.length &&
		portraits.every((portrait) => ANIMALS.includes(portrait))
	);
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
		if (origin === null) origin = performance.now();
		return (t.runningSince ?? 0) + performance.now() - origin;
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
	table.dataset.seats = main.dataset.seats = String(t.seats.length);
	await playing.restore();
	if (readBoardDetail().state === "shuffle")
		previewShuffle(Number(address.get(PARAM.at) ?? 0));
	if (!t.report) {
		const critter = address.get(PARAM.critter);
		if (["owl", CREATURE_HEDGEHOG, CREATURE_MUSHROOM].includes(critter))
			later(
				() => poke($(".c-" + critter, table)),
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
		const head = checkpoints.peek();
		if (head) {
			const restored = await restorePosition(head);
			if (restored.changed) continue;
			if (restored.table) return true;
		} else {
			const result = await checkpoints.restore(() => false, null);
			if (result.changed) continue;
		}
		const home = await checkpoints.home(null, () => preferences.reset());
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
	for (const link of [pageDocument.getElementById(RULES_OPEN), $(PAUSE_RULES)])
		link.href = gameData.rulesPages[g];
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
		areaOrder: populatedAreas,
		game: playingGame,
		rule: gameData.offers[g],
		shared: gameData.shared,
		seeded: buildSeededRandom,
		fingerprint: gameData.fingerprint,
	});
	const keeper = options.keeper ?? checkpoints;
	resetPreviousView();
	releaseTurnLight();
	playing = playSession({
		engine,
		keeper,
		preferences: options.keeper ? undefined : preferences,
		history: options.keeper ? undefined : history,
		areaOf: (id) => playingCards.get(id).area,
		now: () => performance.now(),
		opening: () => {
			const reviewSeed = address.get(PARAM.seed);
			const seed = Number(reviewSeed);
			return {
				seed:
					/^\d+$/.test(reviewSeed ?? "") && seed === seed >>> 0
						? seed
						: crypto.getRandomValues(new Uint32Array(1))[0],
				tableId: crypto.randomUUID(),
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
	if (params.get(PARAM.state) !== STATE_LATE) params.delete(PARAM.card);
	const reviewKeys = new Set(Object.values(PARAM));
	for (const key of new Set(params.keys()))
		if (!reviewKeys.has(key)) params.delete(key);
	for (const key of [PARAM.sound, PARAM.notice, PARAM.dialog, PARAM.ceremony])
		params.delete(key);
	if (params.get(PARAM.game) === GAME_LAST_CARD && !params.has(PARAM.outcome))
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
	const areas = populatedAreas.filter(
		(id) => Array.isArray(head?.areas) && head.areas.includes(id),
	);
	await Promise.all([
		loadAnswerIndex(),
		loadDecks(areas),
		loadTable(gameId),
		loadBoardViews(),
	]);
	const priorSetup = preferences.forTable(head.tableId);
	const engine = makePlaying(gameId, areas, {
		captionShown: priorSetup?.captionShown,
	});
	const restored = await playing.restore(engine.validate, head);
	if (restored.table) {
		const t = restored.table;
		playDraft = restoreTableDraft(t, preferences.read().names);
		guardPlayHistory();
		armPlayClock();
		await resumeAfterRules();
	}
	return restored;
}
