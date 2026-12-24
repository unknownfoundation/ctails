// Count finished games and distribute one first-place credit per finish.
import playedGamesSettings from "../../../src/cloudforest/config/played-games.mjs";
const UPPER_PERCENTILE = 0.9;
const GOALS = ["empty-hand", "top", "list-met"];
const FINISHES = [...GOALS, "supply-exhausted", "board-empty", "decks-spent"];

const COLUMNS = [
	"cell",
	"fingerprint",
	"seed",
	"settings",
	"games",
	"finished",
	"goal",
	"spentSupply",
	"spentBoard",
	"unfinished",
	"turns",
	"minutes",
	"winShare",
	"stepLimit",
	"cutoffs",
	"turnBound",
	"longestObserved",
	"endings",
	"finishShare",
	"ties",
	"steps",
	"activity",
	"comparison",
	"refused",
];

const distribution = (values) => {
	if (!values.length) return null;
	const ordered = [...values].sort((a, b) => a - b);
	return {
		least: ordered[0],
		median:
			(ordered[Math.floor((ordered.length - 1) / 2)] +
				ordered[Math.floor(ordered.length / 2)]) /
			2,
		p90: ordered[Math.ceil(ordered.length * UPPER_PERCENTILE) - 1],
		most: ordered.at(-1),
	};
};

export const summarizePlayedGames = (seats, trials) => {
	const endings = Object.fromEntries(FINISHES.map((reason) => [reason, 0]));
	const credits = Object.fromEntries(seats.map((seat) => [seat, 0]));
	const cutoffs = [];
	const finished = [];
	let ties = 0,
		steps = 0;
	for (const trial of trials) {
		const { reason, winners, seed, gameSeed, gameIndex, step, completedTurns } =
			trial;
		steps += step;
		if (reason === null) {
			cutoffs.push({ seed, gameSeed, gameIndex, step, completedTurns });
			continue;
		}
		if (!Object.hasOwn(endings, reason))
			throw new Error(`Unknown end reason ${reason}`);
		if (
			!winners.length ||
			new Set(winners).size !== winners.length ||
			winners.some((seat) => !Object.hasOwn(credits, seat))
		) {
			throw new Error(`Invalid first places for ${reason}`);
		}
		finished.push(trial);
		endings[reason]++;
		if (winners.length > 1) ties++;
		for (const seat of winners) credits[seat] += 1 / winners.length;
	}
	const count = finished.length;
	const shares = Object.fromEntries(
		seats.map((seat) => [seat, count ? credits[seat] / count : null]),
	);
	return {
		games: trials.length,
		finished: count,
		goal: GOALS.reduce((total, reason) => total + endings[reason], 0),
		spentSupply: endings["supply-exhausted"],
		spentBoard: endings["board-empty"],
		unfinished: cutoffs.length,
		endings,
		finishShare: Object.fromEntries(
			FINISHES.map((reason) => [
				reason,
				count ? endings[reason] / count : null,
			]),
		),
		turns: distribution(finished.map((trial) => trial.completedTurns)),
		minutes: distribution(
			finished.map(
				(trial) => trial.activeMs / playedGamesSettings.minuteDurationMs,
			),
		),
		winShare: shares,
		ties,
		cutoffs,
		steps,
	};
};

export const formatPlayedGamesTable = (rows) => {
	return [
		COLUMNS.join("\t"),
		...rows.map((row) =>
			COLUMNS.map((key) => JSON.stringify(row[key] ?? null)).join("\t"),
		),
	].join("\n");
};
