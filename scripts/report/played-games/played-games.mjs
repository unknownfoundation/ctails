// Play seeded Cloud Forest games and print one tab-separated table with JSON-valued cells.
// Usage: [--game=<id> --seats=<count> --setting=<height-list-count-or-hand-size>] [--decks=<count>] [--games=<count>] [--seed=<seed>] [--areas=<id+id>] [--way=<mode>] [--timer=<seconds>] [--accuracy=<profile>] [--fraction=<fraction>] [--timeout=<profile>] [--strategy=<strategy>] [--stress=<profile>]
// Usage: --matrix [--game=<id> --seats=<count>] [--games=<count>] [--seed=<seed>]
// Usage: --cell=<id> --seed=<seed> --game-index=<index> [--games=<count>]
import "../../shared/require-node-version.mjs";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import {
	FOREST_MATRIX_COORDINATE_CENSUS,
	FOREST_MATRIX_REFUSAL_CENSUS,
} from "../../shared/config/forest-matrix-coverage.mjs";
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
	"decks",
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

const findCensusProblem = (name, entries, expected) => {
	if (entries.length !== expected.count)
		return `matrix coverage: ${name} expected ${expected.count} entries, read ${entries.length}`;
	const digest = createHash("sha256")
		.update(entries.toSorted().join("\n"))
		.digest("hex");
	if (digest !== expected.digest)
		return `matrix coverage: ${name} roster changed (expected ${expected.digest}, read ${digest})`;
};

const findMatrixCoverageProblems = (rows) => {
	const problems = [];
	const byGame = Map.groupBy(rows, ({ cell }) => cell.split("/")[0]);
	for (const [game, census] of Object.entries(
		FOREST_MATRIX_COORDINATE_CENSUS,
	)) {
		const coordinates = (byGame.get(game) ?? []).map(({ cell }) => cell);
		const problem = findCensusProblem(
			`${game} coordinate`,
			coordinates,
			census,
		);
		if (problem) problems.push(problem);
	}
	for (const game of byGame.keys())
		if (!Object.hasOwn(FOREST_MATRIX_COORDINATE_CENSUS, game))
			problems.push(`matrix coverage: unexpected game ${game}`);

	const refusals = rows
		.filter(({ refused }) => refused)
		.map(({ cell, refused }) => `${cell}\t${refused}`);
	const refusalProblem = findCensusProblem(
		"collect refusals",
		refusals,
		FOREST_MATRIX_REFUSAL_CENSUS,
	);
	if (refusalProblem) problems.push(refusalProblem);
	for (const row of rows) {
		const expectedGames = row.refused ? 0 : 1;
		if (
			row.games !== expectedGames ||
			row.finished !== expectedGames ||
			row.unfinished !== 0
		)
			problems.push(
				`matrix coverage: ${row.cell} expected ${expectedGames} finished games, read ${row.finished} of ${row.games} with ${row.unfinished} unfinished`,
			);
	}
	return problems;
};

const run = () => {
	let inputs, plan, requiresFullCoverage;
	try {
		const flags = args();
		inputs = readPlayedGameInputs();
		plan = planPlayedGames(inputs, flags);
		requiresFullCoverage =
			flags.matrix && !flags.game && !flags.seats && plan.games === 1;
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
		const coverageProblems = requiresFullCoverage
			? findMatrixCoverageProblems(rows)
			: [];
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
		for (const problem of coverageProblems) writeProblemLine(problem);
		const findingCount = findings.length + coverageProblems.length;
		writeOutputLine(
			"played-games: " +
				rows.length +
				" cells, " +
				games +
				" games, " +
				steps +
				" steps, " +
				findingCount +
				" findings",
		);
		return findingCount ? 1 : 0;
	} catch (error) {
		writeProblemLine(
			error.details ? JSON.stringify(error.details) : error.message,
		);
		return 1;
	}
};

process.exitCode = run();
