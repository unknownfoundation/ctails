// Play seeded Cloud Forest games and print one tab-separated table with JSON-valued cells.
// Usage: [--game=<id> --seats=<count> --setting=<height-list-count-or-hand-size>] [--games=<count>] [--seed=<seed>] [--areas=<id+id>] [--way=<mode>] [--timer=<seconds>] [--accuracy=<profile>] [--fraction=<fraction>] [--timeout=<profile>] [--strategy=<strategy>] [--stress=<profile>]
// Usage: --matrix [--game=<id> --seats=<count>] [--games=<count>] [--seed=<seed>]
// Usage: --cell=<id> --seed=<seed> --game-index=<index> [--games=<count>]
import "../../shared/node/require-node-version.mjs";
import { parseArgs } from "node:util";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import {
	PlayedGamesInputError,
	readPlayedGameInputs,
	planPlayedGames,
	prepareGameCell,
} from "./matrix-cells.mjs";
import { playGame } from "./play-game.mjs";
import { summarizeSeatActivity } from "./seat-activity.mjs";
import {
	formatPlayedGamesTable,
	summarizePlayedGames,
} from "./played-games-report.mjs";

const stringOptions = [
	"game",
	"seats",
	"setting",
	"games",
	"seed",
	"areas",
	"way",
	"timer",
	"accuracy",
	"fraction",
	"timeout",
	"strategy",
	"stress",
	"cell",
	"game-index",
];

const args = () => {
	const options = Object.fromEntries(
		stringOptions.map((name) => [name, { type: "string" }]),
	);
	const { tokens, values } = parseArgs({
		options: { ...options, matrix: { type: "boolean" } },
		tokens: true,
	});
	if (new Set(tokens.map(({ name }) => name)).size !== tokens.length)
		throw new PlayedGamesInputError("Repeated option");
	return values;
};

const measuredRows = (inputs, plan) => {
	const { seed, games, gameIndex } = plan;
	return plan.cells.map((cell) => {
		const row = {
			cell: cell.id,
			fingerprint: inputs.fingerprint,
			seed,
			settings: cell,
			stepLimit: inputs.settings.stepLimitCount,
		};
		const prepared = prepareGameCell(inputs, cell);
		if (prepared.refused)
			return {
				...row,
				games: 0,
				finished: 0,
				goal: 0,
				spentSupply: 0,
				spentBoard: 0,
				unfinished: 0,
				steps: 0,
				refused: prepared.refused,
			};
		const trials = Array.from(
			{ length: gameIndex === undefined ? games : 1 },
			(_, index) =>
				playGame(cell, prepared, {
					settings: inputs.settings,
					seed,
					gameIndex: gameIndex ?? index,
				}),
		);
		const seats = prepared.draft.seats.map(({ id }) => id);
		const summary = summarizePlayedGames(seats, trials);
		const activity = summarizeSeatActivity(trials);
		if (cell.game === "ladder") {
			const band = inputs.settings.ladderLengthBandMinutes;
			activity.inLengthBand =
				summary.minutes === null
					? null
					: summary.minutes.median >= band.medianMinimum &&
						summary.minutes.median <= band.medianMaximum &&
						summary.minutes.p90 <= band.ninetiethPercentileMaximum;
		}
		return {
			...row,
			...summary,
			turnBound: trials[0].turnBound,
			longestObserved: trials.reduce(
				(max, trial) => Math.max(max, trial.completedTurns),
				0,
			),
			activity,
		};
	});
};

// A cell whose games keep reaching the step limit measured nothing: it is a finding, not a clean row. Every game has an
// end in its rules (the last deck, the board, the list), so a cut game is a game that may never end.
const unfinishedFindings = (rows, { unfinishedMaximumShare }) => {
	return rows.filter(
		(row) => row.games && row.unfinished / row.games > unfinishedMaximumShare,
	);
};

const run = () => {
	let inputs, plan;
	try {
		const flags = args();
		inputs = readPlayedGameInputs();
		plan = planPlayedGames(inputs, flags);
	} catch (error) {
		writeProblemLine(error.message);
		return error instanceof PlayedGamesInputError ||
			error.code?.startsWith("ERR_PARSE_ARGS")
			? 2
			: 1;
	}
	try {
		const rows = measuredRows(inputs, plan);
		writeOutputLine(formatPlayedGamesTable(rows));
		const games = rows.reduce((count, row) => count + row.games, 0);
		const steps = rows.reduce((count, row) => count + row.steps, 0);
		const findings = unfinishedFindings(rows, inputs.settings);
		for (const row of findings)
			writeProblemLine(
				"unfinished: " +
					row.cell +
					" " +
					row.unfinished +
					" of " +
					row.games +
					" games reached the step limit",
			);
		writeOutputLine(
			"played-games: " +
				rows.length +
				" cells, " +
				games +
				" games, " +
				steps +
				" steps, " +
				findings.length +
				" findings",
		);
		return findings.length ? 1 : 0;
	} catch (error) {
		writeProblemLine(
			error.details ? JSON.stringify(error.details) : error.message,
		);
		return 1;
	}
};

process.exitCode = run();
