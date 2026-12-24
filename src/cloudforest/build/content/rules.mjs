// The local rules book joins game settings with the game catalogue.

import { join } from "node:path";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../shared/build/source-record.mjs";
import { SECONDS_PER_MINUTE } from "../../../shared/consts/time.mjs";
import { BANDS } from "../../consts/deck-vocabulary.mjs";
import { GAME } from "../../consts/game-vocabulary.mjs";
import { buildFrozenRecord } from "../../engine/frozen-record.mjs";
import { buildSeatCountKey } from "../../engine/table-seats.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { animals, readPageContent } from "./content.mjs";
import { owlVariants } from "./locales.mjs";
import { config, deck } from "./page-settings.mjs";

const RULES_FOLDER = join(siteSourceFolder, "config", "rules");

const GAME_IDS = Object.freeze({
	"last-card": GAME.lastCard,
	ladder: GAME.ladder,
	collect: GAME.collect,
	"flash-cards": GAME.flash,
});

// Answer timers offer one to three whole minutes.
const TIMER_CHOICE_SECONDS = Object.freeze({
	minimum: SECONDS_PER_MINUTE,
	maximum: 180,
});

const SHARED_HAND_GAMES = Object.freeze([GAME.lastCard, GAME.ladder]);

const SEATS_PATH = "seats";

let siteRules;

const hasExactKeys = (value, keys) =>
	value &&
	Object.keys(value).length === keys.length &&
	keys.every((key) => Object.hasOwn(value, key));

const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;

const hasUniqueValues = (values) => new Set(values).size === values.length;

const hasIncreasingValues = (values) =>
	values.every((value, index) => index === 0 || value > values[index - 1]);

const readRulesRecord = (path, sources) => {
	return readSourceRecord(
		sources.read(resolveSourceRecordPath(path, sources.exists), "utf8"),
	);
};

const read = (path) =>
	readRulesRecord(path, buildSourceFileReader(REPOSITORY_ROOT));

const requireValidSharedSetting = (path) => {
	throw new Error(`config/site.mjs: invalid ${path}`);
};

const requireValidSharedRules = (sharedSettings) => {
	const {
		timer,
		wrongChoiceCount,
		keepScreenAwake,
		turnStep,
		firstPlace,
		handSize,
		stock,
		seatNames,
		owl,
		awards,
	} = sharedSettings;
	if (!hasExactKeys(timer, ["choices", "chosen", "signals", "lastTicks"]))
		requireValidSharedSetting("timer");
	if (
		!(
			Array.isArray(timer.choices) &&
			hasUniqueValues(timer.choices) &&
			timer.choices.length &&
			hasIncreasingValues(timer.choices) &&
			timer.choices.every(
				(seconds) =>
					isPositiveInteger(seconds) &&
					seconds >= TIMER_CHOICE_SECONDS.minimum &&
					seconds <= TIMER_CHOICE_SECONDS.maximum &&
					seconds % SECONDS_PER_MINUTE === 0,
			)
		)
	)
		requireValidSharedSetting("timer.choices");
	if (!timer.choices.includes(timer.chosen))
		requireValidSharedSetting("timer.chosen");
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
		requireValidSharedSetting("timer.signals");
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
		requireValidSharedSetting("timer.lastTicks");
	if (!isPositiveInteger(handSize)) requireValidSharedSetting("handSize");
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
			requireValidSharedSetting(name);
	}
	if (seatNames.minimumSuggestions > seatNames.maximumSuggestions)
		requireValidSharedSetting("seatNames.maximumSuggestions");
	if (!isPositiveInteger(turnStep)) requireValidSharedSetting("turnStep");
	if (!isPositiveInteger(firstPlace)) requireValidSharedSetting("firstPlace");
	if (!isPositiveInteger(wrongChoiceCount))
		requireValidSharedSetting("wrongChoiceCount");
	if (typeof keepScreenAwake !== "boolean")
		requireValidSharedSetting("keepScreenAwake");
	return structuredClone({
		timer,
		wrongChoiceCount,
		keepScreenAwake,
		turnStep,
		firstPlace,
		handSize,
		stock,
		seatNames,
		owl,
		awards,
	});
};

const requireValidFlashRules = (game, requireValidSetting) => {
	const boards = game.seats.map(
		(seats) => game.boardSizeBySeats[buildSeatCountKey(seats)],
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
			(seats) =>
				!isPositiveInteger(game.boardCountBySeats[buildSeatCountKey(seats)]),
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
};

const requireValidCollectRules = (game, handSize, requireValidSetting) => {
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
};

const requireValidDeckChoices = (game, requireValidSetting) => {
	if (
		!(
			Array.isArray(game.deckChoices) &&
			game.deckChoices.length &&
			game.deckChoices.every(isPositiveInteger)
		) ||
		new Set(game.deckChoices).size !== game.deckChoices.length
	)
		requireValidSetting("deckChoices");
	if (!game.deckChoices.includes(game.deckCount))
		requireValidSetting("deckCount");
};

const requireValidLastCardRules = (game, requireValidSetting) => {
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
};

const requireValidLadderRules = (game, requireValidSetting) => {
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
};

const requireValidGameRules = ({
	id,
	folder,
	sharedConfig,
	read: readRule,
}) => {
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
		requireValidDeckChoices(game, requireValidSetting);
	if (id === GAME.lastCard)
		requireValidLastCardRules(game, requireValidSetting);
	if (id === GAME.ladder) requireValidLadderRules(game, requireValidSetting);
	const seats = game.seats.map(Number);
	const playSettings = Object.fromEntries(
		Object.entries(game).flatMap(([key, value]) =>
			key === "deckCount" && SHARED_HAND_GAMES.includes(id)
				? [
						["deckSize", deck.deckSize],
						[key, value],
					]
				: [[key, value]],
		),
	);
	return {
		...playSettings,
		seats,
		...(game.heights && { unit: "rungs" }),
		...(game.listKits && { unit: "services" }),
		...((SHARED_HAND_GAMES.includes(id) || handSize !== undefined) && {
			handSize: handSize ?? sharedConfig.handSize,
		}),
	};
};

const readRules = (rulesFolder, sharedConfig, readRule = read) => {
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
};

export const readRuleSettings = () => {
	readPageContent();
	siteRules ??= readRules(RULES_FOLDER, config);
};

export const buildEffectiveRules = (exported, options) => {
	readRuleSettings();
	const site = options
		? readRules(options.rulesFolder, options.sharedConfig, (path) =>
				readRulesRecord(path, options.sources),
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
	const {
		questionSuitByPrintedSuit: _suitRelation,
		deckSize: _derivedDeckSize,
		...playDeck
	} = deck;
	return buildFrozenRecord({
		shared: {
			...site.shared,
			portraits: animals,
			deck: playDeck,
			owlVariants,
			rankBands: structuredClone(exported.rank_bands),
		},
		games,
	});
};
