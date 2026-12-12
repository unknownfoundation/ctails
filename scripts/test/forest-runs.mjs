// Play seeded Cloud Forest games and print one tab-separated table with JSON-valued cells.
// node scripts/test/forest-runs.mjs [--game=<id> --seats=<count> --setting=<height-list-count-or-hand-size>] [--games=<count>] [--seed=<seed>] [--areas=<id+id>] [--way=<mode>] [--timer=<seconds>] [--accuracy=<profile>] [--fraction=<fraction>] [--timeout=<profile>] [--strategy=<strategy>] [--stress=<profile>]
// node scripts/test/forest-runs.mjs --matrix [--game=<id> --seats=<count>] [--games=<count>] [--seed=<seed>]
// node scripts/test/forest-runs.mjs --cell=<id> --seed=<seed> --game-index=<index> [--games=<count>]
import "../build/node-version.mjs";
import { parseArgs } from "node:util";
import {
	ForestRunInputError,
	forestRunInputs,
	planForestRuns,
	prepareRunCell,
} from "../lib/forest-run-cells.mjs";
import { playForestGame } from "../lib/forest-run-game.mjs";
import { summarizeRunActivity } from "../lib/forest-run-activity.mjs";
import {
	forestRunTable,
	summarizeForestRuns,
} from "../lib/forest-run-report.mjs";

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

function args() {
	const options = Object.fromEntries(
		stringOptions.map((name) => [name, { type: "string" }]),
	);
	const { tokens, values } = parseArgs({
		options: { ...options, matrix: { type: "boolean" } },
		tokens: true,
	});
	if (new Set(tokens.map(({ name }) => name)).size !== tokens.length)
		throw new ForestRunInputError("Repeated option");
	return values;
}

function measuredRows(inputs, plan) {
	const { seed, games, gameIndex } = plan;
	return plan.cells.map((cell) => {
		const row = {
			cell: cell.id,
			fingerprint: inputs.fingerprint,
			seed,
			settings: cell,
			stepLimit: inputs.settings.stepLimit,
		};
		const prepared = prepareRunCell(inputs, cell);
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
				playForestGame(cell, prepared, inputs.settings, {
					seed,
					gameIndex: gameIndex ?? index,
				}),
		);
		const seats = prepared.draft.seats.map(({ id }) => id);
		const summary = summarizeForestRuns(seats, trials);
		const activity = summarizeRunActivity(trials);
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
}

// A cell whose games keep reaching the step limit measured nothing: it is a finding, not a clean row. Every game has an
// end in its rules (the last deck, the board, the list), so a cut game is a game that may never end.
function unfinishedFindings(rows, { unfinishedShareMaximum }) {
	return rows.filter(
		(row) => row.games && row.unfinished / row.games > unfinishedShareMaximum,
	);
}

function run() {
	let inputs, plan;
	try {
		const flags = args();
		inputs = forestRunInputs();
		plan = planForestRuns(inputs, flags);
	} catch (error) {
		console.error(error.message);
		return error instanceof ForestRunInputError ||
			error.code?.startsWith("ERR_PARSE_ARGS")
			? 2
			: 1;
	}
	try {
		const rows = measuredRows(inputs, plan);
		console.log(forestRunTable(rows));
		const games = rows.reduce((count, row) => count + row.games, 0);
		const steps = rows.reduce((count, row) => count + row.steps, 0);
		const findings = unfinishedFindings(rows, inputs.settings);
		for (const row of findings)
			console.error(
				"unfinished: " +
					row.cell +
					" " +
					row.unfinished +
					" of " +
					row.games +
					" games reached the step limit",
			);
		console.log(
			"forest-runs: " +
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
		console.error(
			error.details ? JSON.stringify(error.details) : error.message,
		);
		return 1;
	}
}

process.exitCode = run();
