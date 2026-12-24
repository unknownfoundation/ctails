// Exercise the read-only command through the same entry point an operator uses.
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../../shared/testing/roots.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";

const PLAYED_GAMES_PATTERN = /played-games/;
const CLEAN_PLAYED_GAME_SUMMARY_PATTERN =
	/^played-games: 1 cells, 1 games, \d+ steps, 0 findings$/;
const UNKNOWN_CELL_PATTERN = /Unknown cell/;
const INVALID_SEED_PATTERN = /Invalid seed/;
const GAME_INDEX_0_THROUGH_CASE_INSENSITIVE_PATTERN =
	/game index.*0 through 0/i;
const START_TRIPWIRE_PATTERN = /START TRIPWIRE/;
const UNFINISHED_LADDER_SUMMARY_PATTERN =
	/^unfinished: ladder\/.* 1 of 1 games reached the step limit$/m;
const TRAILING_1_FINDINGS_NEWLINE_PATTERN = /, 1 findings\n$/;
const CARDS_GAME_TAKES_GAMES_WITHOUT_REPEAT_PATTERN =
	/cards_a_game_takes|games_without_repeat/;
const ROUND_BIG_PATTERN = /round-big|round\.big/;
const PLAYED_GAME_REPLAY_COMMAND_PATTERN =
	/^node scripts\/report\/played-games\/played-games\.mjs /m;

const COMMAND = fileURLToPath(
	new URL("../../../../report/played-games/played-games.mjs", import.meta.url),
);
const unrelatedFolder = buildTestScratch("played-games-cwd-");
const sources = buildSourceFileReader();

after(() => rmSync(unrelatedFolder, { recursive: true, force: true }));
const SETUP = [
	"--game=ladder",
	"--seats=2",
	"--setting=5",
	"--areas=cost",
	"--way=aloud",
	"--timer=60",
	"--seed=23",
	"--games=1",
];
const ROOT = 23;
const PROGRAM = new URL(
	"../../../../shared/syntax/read-program.mjs",
	import.meta.url,
).href;

const plantHook = (file, select, replace) => {
	return `import { registerHooks } from 'node:module';
    import { parseScript, readScriptNodes } from ${JSON.stringify(PROGRAM)};
    registerHooks({ load(url, context, next) {
      const loaded = next(url, context);
      if (!url.endsWith(${JSON.stringify(`/${file}`)})) return loaded;
      const source = String(loaded.source);
      const nodes = [...readScriptNodes(parseScript(source, url))].filter(${select.toString()});
      if (nodes.length !== 1) throw new Error('The plant must reach one anchor: ' + url);
      const { node } = nodes[0];
      const planted = (${replace.toString()})(node, source);
      return { ...loaded, source: source.slice(0, node.start) + planted + source.slice(node.end) };
    } });`;
};

const run = (args, hook) => {
	const nodeArgs = hook
		? [`--import=data:text/javascript,${encodeURIComponent(hook)}`]
		: [];
	return spawnSync(process.execPath, [...nodeArgs, COMMAND, ...args], {
		encoding: "utf8",
		cwd: unrelatedFolder,
	});
};

const result = (receipt) => {
	assert.equal(receipt.status, 0, receipt.stderr);
	assert.equal(receipt.stderr, "");
	const [header, row, summary, ...extra] = receipt.stdout.trimEnd().split("\n");
	const fields = header.split("\t");
	const values = row.split("\t").map((value) => JSON.parse(value));
	assert.equal(fields.length, values.length);
	assert.deepEqual(extra, []);
	assert.match(summary, CLEAN_PLAYED_GAME_SUMMARY_PATTERN);
	return Object.fromEntries(
		fields.map((field, index) => [field, values[index]]),
	);
};

const listRecordStrings = (value) => {
	if (typeof value === "string") return [value];
	if (Array.isArray(value)) return value.flatMap(listRecordStrings);
	if (value === null || typeof value !== "object") return [];

	return Object.entries(value).flatMap(([name, child]) => [
		name,
		...listRecordStrings(child),
	]);
};

it("repeats the same rows and status for identical inputs", () => {
	const args = [...SETUP, "--accuracy=right"];
	const first = run(args);
	assert.deepEqual(run(args).stdout, first.stdout);
	const row = result(first);
	assert.equal(row.seed, ROOT);
	assert.equal(row.games, 1);
	assert.equal(row.goal, 1);
	assert.equal(row.unfinished, 0);
	assert.equal(
		Object.values(row.winShare).reduce((total, share) => total + share, 0),
		1,
	);
});

it("replays an exact cell with a game index beyond the default batch", () => {
	const [cell, seed, gameIndex] = [
		"ladder/2/5/cost/aloud/60/right/0.5/none/strategic/plain",
		23,
		200,
	];
	const args = [
		`--cell=${cell}`,
		`--seed=${seed}`,
		`--game-index=${gameIndex}`,
	];
	const explicit = result(run([...args, "--games=201"]));
	const replay = result(run(args));
	assert.deepEqual(replay, explicit);
});

it("rejects an invalid cell, seed or index before starting a table", () => {
	const startTripwire = plantHook(
		"build-table-opening.mjs",
		({ node }) =>
			node.type === "VariableDeclaration" &&
			node.declarations.some(
				(declaration) => declaration.id.name === "rejected",
			),
		() => 'throw new Error("START TRIPWIRE");',
	);
	for (const [args, error] of [
		[["--cell=unrecognised"], new RegExp(UNKNOWN_CELL_PATTERN)],
		[["--seed=-1"], new RegExp(INVALID_SEED_PATTERN)],
		[
			[...SETUP, "--game-index=1"],
			new RegExp(GAME_INDEX_0_THROUGH_CASE_INSENSITIVE_PATTERN),
		],
	]) {
		const bad = run(args, startTripwire);
		assert.equal(bad.status, 2, bad.stderr);
		assert.equal(bad.stdout, "");
		assert.match(bad.stderr, error);
		assert.doesNotMatch(bad.stderr, START_TRIPWIRE_PATTERN);
	}
});

it("ends an all-wrong Ladder when its last deck runs out, and replays it from its coordinates", () => {
	// Nobody climbs, so only the decks can end this game; it ends there, inside the step limit.
	const row = result(run([...SETUP, "--accuracy=wrong"]));
	assert.equal(row.finished, 1);
	assert.equal(row.unfinished, 0);
	assert.equal(row.goal, 0);
	assert.equal(row.endings["decks-spent"], 1);
	assert.ok(row.activity.questionReturns > 0);
	const replay = result(
		run([
			`--cell=${row.cell}`,
			`--seed=${ROOT}`,
			"--game-index=0",
			"--games=1",
		]),
	);
	assert.deepEqual(replay, row);
});

it("replay a broken turn order at its first incorrect step", () => {
	const brokenTurn = plantHook(
		"game-ladder.mjs",
		({ node }) => node.type === "Property" && node.key.name === "nextSeat",
		() => "nextSeat: (table, seat) => seat",
	);
	const failure = run([...SETUP, "--accuracy=right"], brokenTurn);
	assert.equal(failure.status, 1, failure.stderr);
	assert.equal(failure.stdout, "");
	const diagnostic = JSON.parse(failure.stderr);
	assert.equal(diagnostic.seed, ROOT);
	assert.equal(diagnostic.gameIndex, 0);
	assert.equal(diagnostic.step, 4);
	assert.equal(diagnostic.invariant, "turn order");
	assert.equal(diagnostic.action.type, "next");
	const replay = run(
		[
			`--cell=${diagnostic.cell}`,
			`--seed=${diagnostic.seed}`,
			"--game-index=0",
			"--games=1",
		],
		brokenTurn,
	);
	assert.equal(replay.status, failure.status);
	assert.equal(replay.stderr, failure.stderr);
});

it("accepts a Last Card handoff when the next seat needs to draw from the spent deck", () => {
	const row = result(
		run([
			"--cell=last-card/3/6/containers/aloud/120/middle/0.5/none/strategic/plain",
			"--seed=123",
			"--game-index=1",
		]),
	);
	assert.equal(row.steps, 394);
	assert.equal(row.endings["empty-hand"], 1);
	assert.deepEqual(row.winShare, { 1: 0, 2: 1, 3: 0 });
});

it("accepts a Ladder handoff when the next seat needs to draw from the spent deck", () => {
	const row = result(
		run([
			"--cell=ladder/3/15/containers/aloud/120/middle/0.5/none/strategic/plain",
			"--seed=155",
			"--game-index=0",
		]),
	);
	assert.equal(row.steps, 502);
	assert.equal(row.endings.top, 1);
	assert.deepEqual(row.winShare, { 1: 1, 2: 0, 3: 0 });
});

it("a cell whose games keep reaching the step limit is a finding, not a clean row", () => {
	// One step is too few for any game to end, so every game of this cell is cut at the limit.
	const shortLimit = plantHook(
		"matrix-cells.mjs",
		({ node }) =>
			node.type === "VariableDeclarator" &&
			node.id.name === "settings" &&
			node.init?.name === "playedGamesSettings",
		(node, source) =>
			"settings = { ..." +
			source.slice(node.init.start, node.init.end) +
			", stepLimitCount: 1 }",
	);
	const failure = run([...SETUP, "--accuracy=right"], shortLimit);
	assert.equal(failure.status, 1, failure.stderr);
	assert.match(failure.stderr, UNFINISHED_LADDER_SUMMARY_PATTERN);
	assert.match(failure.stdout, TRAILING_1_FINDINGS_NEWLINE_PATTERN);
	const [header, line] = failure.stdout.split("\n");
	const row = Object.fromEntries(
		header
			.split("\t")
			.map((field, index) => [field, JSON.parse(line.split("\t")[index])]),
	);
	const [cutoff] = row.cutoffs;
	assert.deepEqual([cutoff.seed, cutoff.gameIndex, cutoff.step], [ROOT, 0, 1]);
});

it("a pass after a draw that fits is refused as a broken turn pass", () => {
	const passAfterFit = plantHook(
		"table-cycle.mjs",
		({ node }) =>
			node.type === "IfStatement" &&
			node.consequent.expression?.callee?.object?.name === "owed" &&
			node.consequent.expression.callee.property?.name === "shift",
		(node, source) =>
			"if(!debt && rule.fits(table,id)) play.applyEvent('turnPassed',{seat}); " +
			source.slice(node.start, node.end),
	);
	const failure = run(
		[
			"--game=last-card",
			"--seats=2",
			"--setting=6",
			"--areas=cost",
			"--way=aloud",
			"--timer=60",
			"--seed=23",
			"--games=1",
			"--accuracy=right",
		],
		passAfterFit,
	);
	assert.equal(failure.status, 1, failure.stderr);
	assert.equal(JSON.parse(failure.stderr).invariant, "turn pass");
});

it("retires round words, records and the saved calibration command", () => {
	const app = new URL("../../../../../src/cloudforest/", import.meta.url);
	const view = "features/table/views/table.mjs";
	for (const [file, retiredWords] of [
		["src/cloudforest/locales/setup.mjs", ["rounds", "lengthOne"]],
		["src/cloudforest/locales/clock.mjs", ["rounds"]],
		["data/cloudforest/content/table.json", ["round", "nextRound"]],
		["data/cloudforest/review/table.json", ["round", "nextRound"]],
	]) {
		const path = resolveSourceRecordPath(file, sources.exists);
		const text = sources.read(path, "utf8");
		const record = file.endsWith(".mjs")
			? readSourceRecord(text)
			: JSON.parse(text);

		assert.deepEqual(
			listRecordStrings(record).filter((word) => retiredWords.includes(word)),
			[],
			file,
		);
	}

	const bookFile = "data/cloudforest/rules/book.json";
	const book = JSON.parse(sources.read(bookFile, "utf8"));

	assert.deepEqual(
		listRecordStrings(book).filter((word) =>
			CARDS_GAME_TAKES_GAMES_WITHOUT_REPEAT_PATTERN.test(word),
		),
		[],
		bookFile,
	);
	assert.doesNotMatch(
		readFileSync(resolveSourceUrl(new URL(view, app)), "utf8"),
		ROUND_BIG_PATTERN,
		view,
	);
	const { scripts } = JSON.parse(
		readFileSync(
			new URL("../../../../../package.json", import.meta.url),
			"utf8",
		),
	);
	assert.equal(scripts["calibrate:forest"], undefined);
	assert.match(
		readFileSync(
			new URL(
				"../../../../../docs/cloudforest/played-games.md",
				import.meta.url,
			),
			"utf8",
		),
		PLAYED_GAME_REPLAY_COMMAND_PATTERN,
	);
});

it("keeps the played-game command out of the ordinary project check", () => {
	const gate = readFileSync(
		new URL("../../../../run/gates/gates.mjs", import.meta.url),
		"utf8",
	);
	const checks = readFileSync(
		new URL("../../../../check/all/all.mjs", import.meta.url),
		"utf8",
	);
	assert.doesNotMatch(gate + checks, PLAYED_GAMES_PATTERN);
});
