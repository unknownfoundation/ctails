// Plan reproducible cells using the same game, data and settings readers as the site.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readForest } from "../../../src/cloudforest/build/content/content.mjs";
import forestRunSettings from "../../../src/cloudforest/config/forest-runs.mjs";
import { buildEffectiveRules } from "../../../src/cloudforest/build/content/rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { resolveSelectedOffer } from "../../../src/cloudforest/engine/offer.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeatsForTable } from "../../../src/cloudforest/engine/table-seats.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

const siteSourceFolder = "src/cloudforest/";
const ENGINES = { "last-card": lastCardGame, ladder, collect, flash };
const STRATEGIES = ["neutral", "strategic"];
const TIMEOUTS = ["none", "periodic", "all"];
const STRESS = ["plain", "cover", "restore"];
const UINT32_MAX = 0xffffffff;
const CELL_FIELDS = [
	"game",
	"seats",
	"setting",
	"areas",
	"way",
	"timer",
	"accuracy",
	"fraction",
	"timeout",
	"strategy",
	"stress",
];

export class ForestRunInputError extends Error {}

const requireChoice = (value, choices, name) => {
	if (!choices.includes(value))
		throw new ForestRunInputError(
			"Invalid " + name + " " + value + " (choose " + choices.join(", ") + ")",
		);
	return value;
};

const integer = (value, name, maximum, minimum = 0) => {
	if (
		!/^\d+$/.test(value) ||
		Number(value) < minimum ||
		Number(value) > maximum
	) {
		throw new ForestRunInputError(
			"Invalid " +
				name +
				" " +
				value +
				" (expected " +
				minimum +
				" through " +
				maximum +
				")",
		);
	}
	return Number(value);
};

const runSettings = () => {
	const settings = forestRunSettings;
	const {
		accuracyShare: accuracy,
		mixedAccuracyBySeats,
		answerTimeFractionsShare,
		defaultAnswerTimeShare,
		handSizeTrialsCount,
		ladderLengthBandMinutes,
	} = settings;
	const positive = (n) => Number.isSafeInteger(n) && n > 0;
	const distinct = (values) => new Set(values).size === values.length;
	const valid =
		[
			"gamesPerCellCount",
			"stepLimitCount",
			"decisionStepAllowancePerQuestionCount",
			"housekeepingStepsPerSeatCount",
			"decisionDelayMs",
			"interruptionMs",
			"coverFrequencyCount",
			"restoreFrequencyCount",
			"timeoutEveryCount",
		].every((key) => positive(settings[key])) &&
		accuracy.wrong === 0 &&
		accuracy.right === 1 &&
		accuracy.low > 0 &&
		accuracy.middle > accuracy.low &&
		accuracy.middle < 1 &&
		Object.entries(mixedAccuracyBySeats).every(
			([key, rates]) =>
				key === "forSeats" + rates.length &&
				distinct(rates) &&
				rates.every((rate) => Object.hasOwn(accuracy, rate)),
		) &&
		answerTimeFractionsShare.every((n) => n > 0 && n < 1) &&
		distinct(answerTimeFractionsShare) &&
		answerTimeFractionsShare.includes(defaultAnswerTimeShare) &&
		Object.keys(handSizeTrialsCount).length === 1 &&
		handSizeTrialsCount.lastCard.length &&
		handSizeTrialsCount.lastCard.every(positive) &&
		distinct(handSizeTrialsCount.lastCard) &&
		Object.values(ladderLengthBandMinutes).every(positive) &&
		ladderLengthBandMinutes.medianMinimum <=
			ladderLengthBandMinutes.medianMaximum &&
		ladderLengthBandMinutes.medianMaximum <=
			ladderLengthBandMinutes.ninetiethPercentileMaximum &&
		settings.unfinishedMaximumShare >= 0 &&
		settings.unfinishedMaximumShare < 1;
	if (!valid) throw new Error("Invalid config/forest-runs.mjs");
	return settings;
};

export const forestRunInputs = () => {
	const deck = readForest();
	const book = buildEffectiveRules(deck.rules);
	const settings = runSettings();
	const areaOrder = deck.parts.map((part) => part.id);
	const hash = createHash("sha256").update(
		JSON.stringify({
			deck: deck.fingerprint,
			cards: deck.cards,
			areaOrder,
			book,
			settings,
		}),
	);
	const sourceFiles = buildSourceFileReader();
	const sources = [
		...["engine", "adapters", "features", "shared"]
			.flatMap((folder) => sourceFiles.listRoleFiles(siteSourceFolder + folder))
			.filter((name) => name.endsWith(".mjs"))
			.map((name) => sourceFiles.locate(name)),
		...readdirSync(new URL("./", import.meta.url))
			.filter(
				(name) =>
					/^forest-run-.*\.mjs$/.test(name) && !name.endsWith(".test.mjs"),
			)
			.sort()
			.map((name) => new URL(name, import.meta.url)),
		new URL("./forest-runs.mjs", import.meta.url),
		sourceFiles.locate("src/shared/adapters/build-seeded-random.mjs"),
	];
	for (const source of sources) hash.update(readFileSync(source));
	return { deck, book, settings, areaOrder, fingerprint: hash.digest("hex") };
};

const profilesFor = (
	seats,
	{ accuracyShare: accuracy, mixedAccuracyBySeats },
) => {
	const uniform = Object.fromEntries(
		Object.entries(accuracy).map(([id, value]) => [
			id,
			Array(seats).fill(value),
		]),
	);
	const rates = mixedAccuracyBySeats["forSeats" + seats].map(
		(rate) => accuracy[rate],
	);
	return {
		...uniform,
		...Object.fromEntries(
			rates.map((_, offset) => [
				"mixed-" + offset,
				Array.from(
					{ length: seats },
					(_, index) => rates[(index + offset) % rates.length],
				),
			]),
		),
	};
};

const gameChoices = ({ book, settings }, game) => {
	const rule = book.games[game];
	if (!rule?.enabled)
		throw new ForestRunInputError("Unknown or disabled game " + game);
	const baseline =
		rule.heights?.[Math.floor(rule.heights.length / 2)] ??
		rule.defaultListEntries ??
		rule.handSize ??
		"default";
	const trialKey = game === "last-card" ? "lastCard" : game;
	const values =
		rule.heights ??
		(rule.listKits
			? rule.listKits.map(({ services }) => services)
			: [
					...new Set([
						baseline,
						...(settings.handSizeTrialsCount[trialKey] ?? []),
					]),
				]);
	return { rule, baseline, values, strategies: STRATEGIES };
};

const cell = (inputs, flags) => {
	const { book, settings, areaOrder } = inputs;
	const { game } = flags;
	const { rule, baseline, values, strategies } = gameChoices(inputs, game);
	const seats = requireChoice(
		Number(flags.seats ?? rule.seats[0]),
		rule.seats,
		"seats for " + game,
	);
	const setting = requireChoice(
		flags.setting ?? String(baseline),
		values.map(String),
		"setting for " + game,
	);
	const areas =
		flags.areas === undefined || flags.areas === "all"
			? areaOrder
			: flags.areas.split("+");
	if (
		new Set(areas).size !== areas.length ||
		areas.some((area) => !areaOrder.includes(area))
	) {
		throw new ForestRunInputError("Invalid areas " + areas.join("+"));
	}
	const way = requireChoice(
		flags.way ?? rule.ways[0],
		rule.ways,
		"answer mode",
	);
	const timer = requireChoice(
		Number(flags.timer ?? book.shared.timer.chosen),
		book.shared.timer.choices,
		"answer timer",
	);
	const profiles = profilesFor(seats, settings);
	const accuracy = requireChoice(
		flags.accuracy ?? "middle",
		Object.keys(profiles),
		"accuracy profile",
	);
	const fraction = requireChoice(
		Number(flags.fraction ?? settings.defaultAnswerTimeShare),
		settings.answerTimeFractionsShare,
		"answer fraction",
	);
	const timeout = requireChoice(
		flags.timeout ?? "none",
		TIMEOUTS,
		"timeout profile",
	);
	const strategy = requireChoice(
		flags.strategy ?? "strategic",
		strategies,
		"strategy",
	);
	const stress = requireChoice(
		flags.stress ?? "plain",
		STRESS,
		"stress profile",
	);
	const id = [
		game,
		seats,
		setting,
		areas.join("+"),
		way,
		timer,
		accuracy,
		fraction,
		timeout,
		strategy,
		stress,
	].join("/");
	return {
		id,
		game,
		seats,
		setting,
		areas,
		way,
		timer,
		accuracy,
		rates: profiles[accuracy],
		fraction,
		timeout,
		strategy,
		stress,
	};
};

const runCellMatrix = (inputs, filters = {}) => {
	const { book, areaOrder, settings } = inputs;
	const cells = new Map();
	const add = (flags) => {
		const row = cell(inputs, { ...flags, ...filters });
		cells.set(row.id, row);
	};
	const games = filters.game
		? [filters.game]
		: Object.keys(ENGINES).filter((id) => book.games[id]?.enabled);
	for (const game of games) {
		const { rule, baseline, values, strategies } = gameChoices(inputs, game);
		for (const seats of filters.seats ? [Number(filters.seats)] : rule.seats) {
			for (const way of rule.ways) {
				const base = { game, seats, way };
				const levels = rule.heights ?? [baseline];
				for (const setting of levels) {
					const selected = { ...base, setting: String(setting) };
					for (const accuracy of Object.keys(profilesFor(seats, settings)))
						add({ ...selected, accuracy });
					add({ ...selected, accuracy: "wrong", timeout: "all" });
					if (game === "ladder") {
						for (const timer of book.shared.timer.choices) {
							for (const fraction of settings.answerTimeFractionsShare)
								add({ ...selected, timer, fraction });
						}
					}
				}
				for (const areas of [...areaOrder, areaOrder.slice(0, 2).join("+")])
					add({ ...base, areas });
				if (game === "collect") {
					for (const setting of values) {
						for (const strategy of strategies)
							add({ ...base, setting: String(setting), strategy });
					}
				}
				if (game === "last-card")
					for (const setting of values)
						add({ ...base, setting: String(setting) });
			}
		}
		const stress = {
			game,
			seats: filters.seats ?? rule.seats[0],
			areas: areaOrder.at(-1),
			accuracy: "right",
		};
		add({ ...stress, stress: "cover" });
		add({ ...stress, stress: "restore", timeout: "periodic" });
	}
	return [...cells.values()];
};

export const planForestRuns = (inputs, flags) => {
	const {
		seed: seedText = "0",
		games: gamesText,
		cell: cellId,
		"game-index": index,
		matrix,
		...selection
	} = flags;
	const seed = integer(seedText, "seed", UINT32_MAX);
	const games =
		gamesText === undefined
			? inputs.settings.gamesPerCellCount
			: integer(gamesText, "game count", UINT32_MAX, 1);
	const maximumIndex =
		cellId !== undefined && gamesText === undefined ? UINT32_MAX : games - 1;
	const gameIndex =
		index === undefined
			? undefined
			: integer(index, "game index", maximumIndex);
	let cells;
	if (cellId !== undefined) {
		if (matrix || Object.keys(selection).length)
			throw new ForestRunInputError("Use --cell without setup or matrix flags");
		const parts = cellId.split("/");
		try {
			if (parts.length === CELL_FIELDS.length) {
				const selected = cell(
					inputs,
					Object.fromEntries(CELL_FIELDS.map((key, i) => [key, parts[i]])),
				);
				if (selected.id === cellId) cells = [selected];
			}
		} catch (error) {
			if (!(error instanceof ForestRunInputError)) throw error;
		}
		if (!cells) throw new ForestRunInputError("Unknown cell " + cellId);
	} else if (matrix || !Object.keys(selection).length) {
		if (
			Object.keys(selection).some((key) => key !== "game" && key !== "seats") ||
			(selection.seats && !selection.game)
		) {
			throw new ForestRunInputError("Filter the matrix by game and seats");
		}
		cells = runCellMatrix(inputs, selection);
	} else {
		if (!selection.game)
			throw new ForestRunInputError("Select a game with --game");
		const timers =
			selection.timer || gameIndex !== undefined
				? [selection.timer]
				: inputs.book.shared.timer.choices;
		cells = timers.map((timer) => cell(inputs, { ...selection, timer }));
	}
	if (gameIndex !== undefined && cells.length !== 1)
		throw new ForestRunInputError("Replay one exact cell with --cell");
	return { cells, seed, games, gameIndex };
};

export const prepareRunCell = ({ deck, book, areaOrder }, cell) => {
	const base = book.games[cell.game];
	const handSize = Number(cell.setting);
	const rule = cell.game === "last-card" ? { ...base, handSize } : base;
	const shared =
		cell.game === "last-card" ? { ...book.shared, handSize } : book.shared;
	const offer = resolveSelectedOffer({
		rule,
		cards: deck.cards,
		seats: cell.seats,
		areas: cell.areas,
	});
	if (rule.listKits && !offer.counts.includes(Number(cell.setting)))
		return { refused: "collect-list-undersupplied" };
	if (offer.reasons.length || !offer.pool.length) {
		return {
			refused:
				offer.reasons.map(({ code }) => code).join(", ") ||
				"empty question pool",
		};
	}
	const game = ENGINES[cell.game];
	const draft = {
		game: cell.game,
		areas: cell.areas,
		seats: buildSeatsForTable(cell.seats, shared.portraits),
		way: cell.way,
		answerSeconds: cell.timer,
		...(rule.heights && { height: Number(cell.setting) }),
		...(rule.listKits && { services: Number(cell.setting) }),
	};
	const cards = new Map(offer.pool.map((card) => [card.id, card]));
	const engine = tableEngine({
		game,
		rule,
		shared,
		cards: offer.pool,
		areaOrder,
		seeded: buildSeededRandom,
		fingerprint: deck.fingerprint,
	});
	return { engine, draft, cards, rule, endReasons: game.endReasons };
};
