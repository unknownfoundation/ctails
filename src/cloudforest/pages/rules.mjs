// The local rules book joins game settings with the game catalogue.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../shared/build/source-record.mjs";
import { existsSync, readFileSync } from "node:fs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { requireValidRecord } from "../../shared/build/schema.mjs";
import { SOURCE_ROOT, APP } from "./paths.mjs";
import { CONFIG, DECK } from "./page-settings.mjs";
import { GAME, GAME_LAST_CARD } from "../engine/offer.mjs";
import { BANDS } from "../engine/deck/deck-vocabulary.mjs";
import { ANIMALS, OWL_VARIANTS, initializePageContent } from "./content.mjs";

const RULES_FOLDER = join(APP, "config", "rules");
const GAME_IDS = Object.freeze({
	"last-card": "last-card",
	ladder: "ladder",
	collect: "collect",
	"flash-cards": "flash",
});
// the answer time is chosen in whole minutes, one to three
const TIMER_MINIMUM = 60;
const TIMER_MAXIMUM = 180;
const TIMER_STEP = 60;
const SEATS_PATH = "seats";
const hasExactKeys = (value, keys) =>
	value &&
	Object.keys(value).length === keys.length &&
	keys.every((key) => Object.hasOwn(value, key));
const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
const areValuesUnique = (values) => new Set(values).size === values.length;
const areValuesIncreasing = (values) =>
	values.every((value, index) => index === 0 || value > values[index - 1]);
const read = (path) =>
	readRulesRecord(path, buildSourceFileReader(SOURCE_ROOT));

function readRulesRecord(path, sources) {
	return readSourceRecord(
		sources.read(resolveSourceRecordPath(path, sources.exists), "utf8"),
	);
}

let siteRules;
export function initializeRuleSettings() {
	initializePageContent();
	siteRules ??= readRules(RULES_FOLDER, CONFIG);
}
export const findGameRules = (id) => siteRules.games[id];
export const listSeatCounts = (id) =>
	findGameRules(id).seats.filter(Number.isInteger);

export function buildEffectiveRules(exported, options) {
	initializeRuleSettings();
	// A caller's rules folder is independent of the site's logical source locations.
	const readRule = options?.sources
		? (path) => readRulesRecord(path, options.sources)
		: options?.rulesFolder == null
			? read
			: (path) =>
					readSourceRecord(
						readFileSync(resolveSourceRecordPath(path, existsSync), "utf8"),
					);
	const site = options
		? readRules(
				options.rulesFolder ?? RULES_FOLDER,
				options.sharedConfig ?? CONFIG,
				readRule,
			)
		: siteRules;
	const games = {};
	for (const row of exported.games) {
		const id = Object.hasOwn(GAME_IDS, row.game) && GAME_IDS[row.game];
		if (!id || Object.hasOwn(games, id))
			throw new Error("Game catalogue: unknown or duplicate game " + row.game);
		games[id] = {
			id,
			...site.games[id],
			dataGame: row.game,
			fingerprint: exported.fingerprint,
			enabled: row.is_offered,
		};
	}
	if (Object.keys(games).length !== Object.keys(site.games).length) {
		throw new Error("The rules book has an incomplete game catalogue");
	}
	return freezeRules({
		shared: {
			...site.shared,
			portraits: ANIMALS,
			deck: DECK,
			owlVariants: OWL_VARIANTS,
			rankBands: structuredClone(exported.rank_bands),
		},
		games,
	});
}

function freezeRules(value) {
	if (value && typeof value === "object") {
		Object.values(value).forEach(freezeRules);
		Object.freeze(value);
	}
	return value;
}

function validateSharedRules(config) {
	const {
		timer,
		wrongChoiceCount,
		keepScreenAwake,
		starterAdvance,
		firstPlace,
		handSize,
		stock,
		seatNames,
		owl,
		awards,
	} = config;
	const rejectSetting = (path) => {
		throw new Error("config/site.mjs: invalid " + path);
	};
	if (!hasExactKeys(timer, ["choices", "chosen", "signals", "lastTicks"]))
		rejectSetting("timer");
	if (
		!Array.isArray(timer.choices) ||
		!areValuesUnique(timer.choices) ||
		!timer.choices.length ||
		!areValuesIncreasing(timer.choices) ||
		!timer.choices.every(
			(seconds) =>
				isPositiveInteger(seconds) &&
				seconds >= TIMER_MINIMUM &&
				seconds <= TIMER_MAXIMUM &&
				(seconds - TIMER_MINIMUM) % TIMER_STEP === 0,
		)
	)
		rejectSetting("timer.choices");
	if (!timer.choices.includes(timer.chosen)) rejectSetting("timer.chosen");
	// a signal sounds only under the time chosen, so it must be under the longest choice to sound for any
	if (
		!Array.isArray(timer.signals) ||
		!timer.signals.length ||
		!timer.signals.every(
			(seconds, index) =>
				isPositiveInteger(seconds) &&
				seconds < timer.choices.at(-1) &&
				(index === 0 || seconds < timer.signals[index - 1]),
		)
	)
		rejectSetting("timer.signals");
	if (
		!Array.isArray(timer.lastTicks) ||
		!timer.lastTicks.length ||
		!areValuesUnique(timer.lastTicks) ||
		!timer.lastTicks.every(
			(seconds) =>
				isPositiveInteger(seconds) && seconds <= timer.signals.at(-1),
		)
	)
		rejectSetting("timer.lastTicks");
	if (!isPositiveInteger(handSize)) rejectSetting("handSize");
	for (const [name, group, keys] of [
		["stock", stock, ["topUpSize"]],
		[
			"seatNames",
			seatNames,
			[
				"minimumSuggestions",
				"maximumSuggestions",
				"maximumWords",
				"maximumCharacters",
			],
		],
		["owl", owl, ["minimumVariants"]],
		["awards", awards, ["durationMs"]],
	]) {
		if (
			!hasExactKeys(group, keys) ||
			!keys.every((key) => isPositiveInteger(group[key]))
		)
			rejectSetting(name);
	}
	if (seatNames.minimumSuggestions > seatNames.maximumSuggestions)
		rejectSetting("seatNames.maximumSuggestions");
	if (!isPositiveInteger(starterAdvance)) rejectSetting("starterAdvance");
	if (!isPositiveInteger(firstPlace)) rejectSetting("firstPlace");
	if (!isPositiveInteger(wrongChoiceCount)) rejectSetting("wrongChoiceCount");
	if (typeof keepScreenAwake !== "boolean") rejectSetting("keepScreenAwake");
	return structuredClone({
		timer,
		wrongChoiceCount,
		keepScreenAwake,
		starterAdvance,
		firstPlace,
		handSize,
		stock,
		seatNames,
		owl,
		awards,
	});
}

function validateFlashRules(game, rejectSetting) {
	const boards = game.seats.map(
		(seats) => game.boardSizeBySeats["forSeats" + seats],
	);
	if (
		boards.some(
			(size, index) =>
				!isPositiveInteger(size) || size % Number(game.seats[index]),
		)
	)
		rejectSetting("boardSizeBySeats");
	if (
		game.seats.some(
			(seats) => !isPositiveInteger(game.boardCountBySeats["forSeats" + seats]),
		)
	)
		rejectSetting("boardCountBySeats");
	if (
		!isPositiveInteger(game.hardPlacesPerBoard) ||
		game.hardPlacesPerBoard > Math.min(...boards)
	)
		rejectSetting("hardPlacesPerBoard");
	if (game.initialScore < 0) rejectSetting("initialScore");
	const scores = BANDS.map((band) => game.pointsByPrintedBand[band]);
	if (
		!scores.every(
			(score, index) =>
				isPositiveInteger(score) && (index === 0 || score >= scores[index - 1]),
		)
	)
		rejectSetting("pointsByPrintedBand");
}

function validateCollectRules(game, handSize, rejectSetting) {
	const counts = game.listKits.map(({ services }) => services);
	if (!areValuesIncreasing(counts) || !counts.includes(game.defaultListEntries))
		rejectSetting("defaultListEntries");
	if (
		!isPositiveInteger(handSize) ||
		counts.some((count) => !isPositiveInteger(count) || count > handSize)
	)
		rejectSetting("handSize");
	for (const { services, simple, middle, hard } of game.listKits) {
		if (
			![simple, middle, hard].every(isPositiveInteger) ||
			simple + middle + hard !== services
		)
			rejectSetting("listKits for " + services + " services");
	}
	if (!isPositiveInteger(game.entryCopies)) rejectSetting("entryCopies");
	if (!Number.isInteger(game.spareCardsPerSeat) || game.spareCardsPerSeat < 0)
		rejectSetting("spareCardsPerSeat");
	if (game.jokerCount > DECK.jokerPictureIds.length)
		rejectSetting("jokerCount");
}

function validateDeckChoices(id, game, rejectSetting) {
	if (
		id !== GAME.collect &&
		game.deckSize !== DECK.ranks.length * DECK.playSuits.length
	)
		rejectSetting("deckSize");
	if (
		!Array.isArray(game.deckChoices) ||
		!game.deckChoices.length ||
		!game.deckChoices.every(isPositiveInteger) ||
		new Set(game.deckChoices).size !== game.deckChoices.length
	)
		rejectSetting("deckChoices");
	if (!game.deckChoices.includes(game.deckRebuildLimit))
		rejectSetting("deckRebuildLimit");
}

function validateLastCardRules(game, rejectSetting) {
	if (!isPositiveInteger(game.wrongDrawCount)) rejectSetting("wrongDrawCount");
	if (!isPositiveInteger(game.jackSkipCount)) rejectSetting("jackSkipCount");
	for (const key of [
		"queenExtraCount",
		"kingDrawCount",
		"aceReplaySeatCount",
		"jokerCount",
	]) {
		if (!isPositiveInteger(game[key])) rejectSetting(key);
	}
	if (game.jokerCount > DECK.jokerPictureIds.length)
		rejectSetting("jokerCount");
}

function validateLadderRules(game, rejectSetting) {
	for (const key of ["numberWeight", "courtWeight", "aceWeight"]) {
		if (!isPositiveInteger(game[key])) rejectSetting(key);
	}
	const bands = Object.values(game.answerBandsByType).flat();
	if (
		bands.length !== BANDS.length ||
		!BANDS.every((band) => bands.includes(band))
	)
		rejectSetting("answerBandsByType");
	if (
		!game.heights.every(isPositiveInteger) ||
		!areValuesIncreasing(game.heights)
	)
		rejectSetting("heights");
	if (
		!Number.isSafeInteger(game.base) ||
		game.base < 0 ||
		game.heights.some((height) => !Number.isSafeInteger(game.base + height))
	)
		rejectSetting("base");
}

function validateGameRules(id, folder, sharedConfig, read) {
	const path = join(folder, id + ".mjs");
	const record = read(path);
	const findings = requireValidRecord(
		read(join(folder, id + ".schema.json")),
		record,
		{
			root: path,
		},
	);
	if (findings.length) throw new Error(findings.join("\n"));
	const rejectSetting = (key) => {
		throw new Error(path + ": invalid " + key);
	};
	const { handSize, ...game } = record;
	if (
		!areValuesUnique(game.seats) ||
		!game.seats.length ||
		game.seats.some((seat) => !sharedConfig.seats.choices.includes(seat))
	)
		rejectSetting(SEATS_PATH);
	if (!areValuesUnique(game.ways)) rejectSetting("ways");
	for (const [type, bands] of Object.entries(game.answerBandsByType)) {
		if (!areValuesUnique(bands)) rejectSetting("answerBandsByType." + type);
	}
	if (id === GAME.flash) validateFlashRules(game, rejectSetting);
	if (id === GAME.collect) validateCollectRules(game, handSize, rejectSetting);
	if (game.deckChoices !== undefined)
		validateDeckChoices(id, game, rejectSetting);
	if (id === GAME_LAST_CARD) validateLastCardRules(game, rejectSetting);
	if (id === GAME_IDS.ladder) validateLadderRules(game, rejectSetting);
	const seats = game.seats.map(Number);
	return {
		...game,
		seats,
		...(game.heights && { unit: "rungs" }),
		...(game.listKits && { unit: "services" }),
		...((id === GAME_LAST_CARD ||
			id === GAME.ladder ||
			handSize !== undefined) && {
			handSize: handSize ?? sharedConfig.handSize,
		}),
	};
}

function readRules(rulesFolder, sharedConfig, readRule = read) {
	const shared = validateSharedRules(sharedConfig);
	const games = Object.fromEntries(
		sharedConfig.games.map((id) => [
			id,
			validateGameRules(id, rulesFolder, sharedConfig, readRule),
		]),
	);
	return freezeRules({ shared, games });
}
