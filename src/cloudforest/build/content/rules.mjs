// The local rules book joins game settings with the game catalogue.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../shared/build/source-record.mjs";
import { existsSync, readFileSync } from "node:fs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { join } from "node:path";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { config, deck } from "./page-settings.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { BANDS } from "../../engine/deck/deck-vocabulary.mjs";
import {
	animals,
	owlVariants,
	startPageContent,
	buildFrozenRecord,
} from "./content.mjs";

const RULES_FOLDER = join(siteSourceFolder, "config", "rules");
const GAME_IDS = Object.freeze({
	"last-card": GAME.lastCard,
	ladder: GAME.ladder,
	collect: GAME.collect,
	"flash-cards": GAME.flash,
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
const hasUniqueValues = (values) => new Set(values).size === values.length;
const hasIncreasingValues = (values) =>
	values.every((value, index) => index === 0 || value > values[index - 1]);
const read = (path) =>
	readRulesRecord(path, buildSourceFileReader(REPOSITORY_ROOT));

function readRulesRecord(path, sources) {
	return readSourceRecord(
		sources.read(resolveSourceRecordPath(path, sources.exists), "utf8"),
	);
}

let siteRules;
export function startRuleSettings() {
	startPageContent();
	siteRules ??= readRules(RULES_FOLDER, config);
}
export const findGameRules = (id) => siteRules.games[id];
export const listSeatCounts = (id) =>
	findGameRules(id).seats.filter(Number.isInteger);

export function buildEffectiveRules(exported, options) {
	startRuleSettings();
	// A caller's rules folder is independent of the site's logical source locations.
	let readRule;
	if (options?.sources) {
		readRule = (path) => readRulesRecord(path, options.sources);
	} else {
		if ((options?.rulesFolder ?? null) === null) {
			readRule = read;
		} else {
			readRule = (path) =>
				readSourceRecord(
					readFileSync(resolveSourceRecordPath(path, existsSync), "utf8"),
				);
		}
	}
	const site = options
		? readRules(
				options.rulesFolder ?? RULES_FOLDER,
				options.sharedConfig ?? config,
				readRule,
			)
		: siteRules;
	const games = {};
	for (const row of exported.games) {
		const id = Object.hasOwn(GAME_IDS, row.game) && GAME_IDS[row.game];
		if (!id || Object.hasOwn(games, id))
			throw new Error(`Game catalogue: unknown or duplicate game ${row.game}`);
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
	return buildFrozenRecord({
		shared: {
			...site.shared,
			portraits: animals,
			deck,
			owlVariants,
			rankBands: structuredClone(exported.rank_bands),
		},
		games,
	});
}

function requireValidSharedRules(sharedSettings) {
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
	} = sharedSettings;
	const requireValidSetting = (path) => {
		throw new Error(`config/site.mjs: invalid ${path}`);
	};
	if (!hasExactKeys(timer, ["choices", "chosen", "signals", "lastTicks"]))
		requireValidSetting("timer");
	if (
		!(
			Array.isArray(timer.choices) &&
			hasUniqueValues(timer.choices) &&
			timer.choices.length &&
			hasIncreasingValues(timer.choices) &&
			timer.choices.every(
				(seconds) =>
					isPositiveInteger(seconds) &&
					seconds >= TIMER_MINIMUM &&
					seconds <= TIMER_MAXIMUM &&
					(seconds - TIMER_MINIMUM) % TIMER_STEP === 0,
			)
		)
	)
		requireValidSetting("timer.choices");
	if (!timer.choices.includes(timer.chosen))
		requireValidSetting("timer.chosen");
	// a signal sounds only under the time chosen, so it must be under the longest choice to sound for any
	if (
		!(
			Array.isArray(timer.signals) &&
			timer.signals.length &&
			timer.signals.every(
				(seconds, index) =>
					isPositiveInteger(seconds) &&
					seconds < timer.choices.at(-1) &&
					(index === 0 || seconds < timer.signals[index - 1]),
			)
		)
	)
		requireValidSetting("timer.signals");
	if (
		!(
			Array.isArray(timer.lastTicks) &&
			timer.lastTicks.length &&
			hasUniqueValues(timer.lastTicks) &&
			timer.lastTicks.every(
				(seconds) =>
					isPositiveInteger(seconds) && seconds <= timer.signals.at(-1),
			)
		)
	)
		requireValidSetting("timer.lastTicks");
	if (!isPositiveInteger(handSize)) requireValidSetting("handSize");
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
			!(
				hasExactKeys(group, keys) &&
				keys.every((key) => isPositiveInteger(group[key]))
			)
		)
			requireValidSetting(name);
	}
	if (seatNames.minimumSuggestions > seatNames.maximumSuggestions)
		requireValidSetting("seatNames.maximumSuggestions");
	if (!isPositiveInteger(starterAdvance)) requireValidSetting("starterAdvance");
	if (!isPositiveInteger(firstPlace)) requireValidSetting("firstPlace");
	if (!isPositiveInteger(wrongChoiceCount))
		requireValidSetting("wrongChoiceCount");
	if (typeof keepScreenAwake !== "boolean")
		requireValidSetting("keepScreenAwake");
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

function requireValidFlashRules(game, requireValidSetting) {
	const boards = game.seats.map(
		(seats) => game.boardSizeBySeats[`forSeats${seats}`],
	);
	if (
		boards.some(
			(size, index) =>
				!isPositiveInteger(size) || size % Number(game.seats[index]),
		)
	)
		requireValidSetting("boardSizeBySeats");
	if (
		game.seats.some(
			(seats) => !isPositiveInteger(game.boardCountBySeats[`forSeats${seats}`]),
		)
	)
		requireValidSetting("boardCountBySeats");
	if (
		!isPositiveInteger(game.hardPlacesPerBoard) ||
		game.hardPlacesPerBoard > Math.min(...boards)
	)
		requireValidSetting("hardPlacesPerBoard");
	if (game.initialScore < 0) requireValidSetting("initialScore");
	const scores = BANDS.map((band) => game.pointsByPrintedBand[band]);
	if (
		!scores.every(
			(score, index) =>
				isPositiveInteger(score) && (index === 0 || score >= scores[index - 1]),
		)
	)
		requireValidSetting("pointsByPrintedBand");
}

function requireValidCollectRules(game, handSize, requireValidSetting) {
	const counts = game.listKits.map(({ services }) => services);
	if (
		!(hasIncreasingValues(counts) && counts.includes(game.defaultListEntries))
	)
		requireValidSetting("defaultListEntries");
	if (
		!isPositiveInteger(handSize) ||
		counts.some((count) => !isPositiveInteger(count) || count > handSize)
	)
		requireValidSetting("handSize");
	for (const { services, simple, middle, hard } of game.listKits) {
		if (
			![simple, middle, hard].every(isPositiveInteger) ||
			simple + middle + hard !== services
		)
			requireValidSetting(`listKits for ${services} services`);
	}
	if (!isPositiveInteger(game.entryCopies)) requireValidSetting("entryCopies");
	if (!Number.isInteger(game.spareCardsPerSeat) || game.spareCardsPerSeat < 0)
		requireValidSetting("spareCardsPerSeat");
	if (game.jokerCount > deck.jokerPictureIds.length)
		requireValidSetting("jokerCount");
}

function requireValidDeckChoices(id, game, requireValidSetting) {
	if (
		id !== GAME.collect &&
		game.deckSize !== deck.ranks.length * deck.playSuits.length
	)
		requireValidSetting("deckSize");
	if (
		!(
			Array.isArray(game.deckChoices) &&
			game.deckChoices.length &&
			game.deckChoices.every(isPositiveInteger)
		) ||
		new Set(game.deckChoices).size !== game.deckChoices.length
	)
		requireValidSetting("deckChoices");
	if (!game.deckChoices.includes(game.deckRebuildLimit))
		requireValidSetting("deckRebuildLimit");
}

function requireValidLastCardRules(game, requireValidSetting) {
	if (!isPositiveInteger(game.wrongDrawCount))
		requireValidSetting("wrongDrawCount");
	if (!isPositiveInteger(game.jackSkipCount))
		requireValidSetting("jackSkipCount");
	for (const key of [
		"queenExtraCount",
		"kingDrawCount",
		"aceReplaySeatCount",
		"jokerCount",
	]) {
		if (!isPositiveInteger(game[key])) requireValidSetting(key);
	}
	if (game.jokerCount > deck.jokerPictureIds.length)
		requireValidSetting("jokerCount");
}

function requireValidLadderRules(game, requireValidSetting) {
	for (const key of ["numberWeight", "courtWeight", "aceWeight"]) {
		if (!isPositiveInteger(game[key])) requireValidSetting(key);
	}
	const bands = Object.values(game.answerBandsByType).flat();
	if (
		bands.length !== BANDS.length ||
		!BANDS.every((band) => bands.includes(band))
	)
		requireValidSetting("answerBandsByType");
	if (
		!(
			game.heights.every(isPositiveInteger) && hasIncreasingValues(game.heights)
		)
	)
		requireValidSetting("heights");
	if (
		!Number.isSafeInteger(game.base) ||
		game.base < 0 ||
		game.heights.some((height) => !Number.isSafeInteger(game.base + height))
	)
		requireValidSetting("base");
}

function requireValidGameRules({ id, folder, sharedConfig, read: readRule }) {
	const path = join(folder, `${id}.mjs`);
	const record = readRule(path);
	const findings = checkRecord(
		readRule(join(folder, `${id}.schema.json`)),
		record,
		{
			root: path,
		},
	);
	if (findings.length) throw new Error(findings.join("\n"));
	const requireValidSetting = (key) => {
		throw new Error(`${path}: invalid ${key}`);
	};
	const { handSize, ...game } = record;
	if (
		!(hasUniqueValues(game.seats) && game.seats.length) ||
		game.seats.some((seat) => !sharedConfig.seats.choices.includes(seat))
	)
		requireValidSetting(SEATS_PATH);
	if (!hasUniqueValues(game.ways)) requireValidSetting("ways");
	for (const [type, bands] of Object.entries(game.answerBandsByType)) {
		if (!hasUniqueValues(bands))
			requireValidSetting(`answerBandsByType.${type}`);
	}
	if (id === GAME.flash) requireValidFlashRules(game, requireValidSetting);
	if (id === GAME.collect)
		requireValidCollectRules(game, handSize, requireValidSetting);
	if (game.deckChoices !== undefined)
		requireValidDeckChoices(id, game, requireValidSetting);
	if (id === GAME.lastCard)
		requireValidLastCardRules(game, requireValidSetting);
	if (id === GAME_IDS.ladder)
		requireValidLadderRules(game, requireValidSetting);
	const seats = game.seats.map(Number);
	return {
		...game,
		seats,
		...(game.heights && { unit: "rungs" }),
		...(game.listKits && { unit: "services" }),
		...((id === GAME.lastCard ||
			id === GAME.ladder ||
			handSize !== undefined) && {
			handSize: handSize ?? sharedConfig.handSize,
		}),
	};
}

function readRules(rulesFolder, sharedConfig, readRule = read) {
	const shared = requireValidSharedRules(sharedConfig);
	const games = Object.fromEntries(
		sharedConfig.games.map((id) => [
			id,
			requireValidGameRules({
				id,
				folder: rulesFolder,
				sharedConfig,
				read: readRule,
			}),
		]),
	);
	return buildFrozenRecord({ shared, games });
}
