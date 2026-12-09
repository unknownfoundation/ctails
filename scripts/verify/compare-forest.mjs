// Compare complete live Forest games within a named partition of the declared population.
import { realpathSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { forestPopulation } from './forest/forest-population.mjs';
import { qualificationCells } from './forest/forest-qualification.mjs';
import { openForestTree } from './forest/forest-tree.mjs';
import { playRows } from './forest/forest-workers.mjs';
import { GAME_SEEDS } from './forest/forest-trial.mjs';

const EXIT = { equal: 0, different: 1, incomplete: 2, 'invalid-input': 3 };
const MINUTE = 60_000;
const WHOLE_MINUTES = 15;

function positiveInteger(value, minimum) {
  return typeof value === 'string' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) >= minimum;
}

function summarizeReach(rows) {
  const groups = new Map();
  for (const row of rows) {
    const { game, seats } = row.cell;
    const key = game + '/' + seats;
    if (!groups.has(key)) groups.set(key, { game, seats, witnesses: {}, expected: new Set() });
    const { witnesses, expected } = groups.get(key);
    for (const name of row.neverReached) expected.add(name);
    for (const name of row.reached) witnesses[name] ??= row.index;
  }
  return [...groups.values()].map(({ game, seats, witnesses, expected }) => ({
    game, seats, witnesses, missing: [...expected].filter(name => !(name in witnesses)).sort()
  }));
}

export async function compareForest(options) {
  const started = performance.now();
  const receipt = { schemaVersion: 2, status: 'invalid-input', roots: { base: options.base, candidate: options.candidate },
    normalization: 'none; internal function and module names are not table fields',
    sources: { seeds: GAME_SEEDS, clock: 'shared monotonic milliseconds starting at zero; player elapsed time and configured interruptionMs' },
    population: null, partition: null, rows: [], games: 0, transitions: 0, minutes: 0 };
  try {
    if (![options.base, options.candidate].every(value => typeof value === 'string' && isAbsolute(value))) {
      throw new Error('base and candidate must be absolute source tree paths');
    }
    const size = options.size ?? '1';
    const qualification = options.partition?.startsWith('qualification-') ?? false;
    const number = qualification ? options.partition.slice('qualification-'.length) : options.partition ?? '0';
    if (!positiveInteger(size, 1) || !positiveInteger(number, 0) || !Number.isSafeInteger(Number(size) * Number(number))) {
      throw new Error('size must be positive and partition must be a nonnegative safe integer');
    }
    if (process.versions.node.split('.')[0] !== '24') throw new Error('Forest comparison requires Node.js 24');
    for (const path of [options.base, options.candidate]) {
      if (!statSync(path, { throwIfNoEntry: false })?.isDirectory()) throw new Error('source tree must be a directory: ' + path);
    }
    receipt.status = 'incomplete';
    const base = await openForestTree(options.base);
    const candidate = await openForestTree(options.candidate);
    Object.assign(receipt.sources, { baseGenerator: base.generator, candidateGenerator: candidate.generator,
      playerGenerator: base.generator, player: 'base forestPlayer chooses a single action for both sessions',
      history: 'first seed starts fresh; second starts with the first question answered in each selected area' });
    const planned = forestPopulation(base, base.seeded);
    const other = forestPopulation(candidate, base.seeded);
    const { count } = planned;
    receipt.population = { name: 'full rule cross with feasible pairwise player and context coverage',
      count, lawful: count - planned.refusedCount, refused: planned.refusedCount, primaryCells: planned.primary.length,
      primary: planned.primary, coverage: planned.coverage, areaSubsets: planned.areas, seedsPerRow: GAME_SEEDS.length,
      rows: planned.rows.map(({ rates, areas, ...fields }) => fields) };
    const whole = options.size === undefined && options.partition === undefined;
    const selection = qualification ? qualificationCells(planned.rows) : null;
    const selectionCount = selection?.length ?? count;
    const width = whole ? count : Number(size);
    const start = Number(number) * width;
    if (start >= selectionCount) { receipt.status = 'invalid-input'; throw new Error('partition begins beyond the declared population'); }
    receipt.partition = { name: options.partition ?? '0', scope: qualification ? 'qualification' : 'population',
      number: Number(number), size: width, start, endExclusive: Math.min(start + width, selectionCount),
      selectionCount, total: Math.ceil(selectionCount / width), minutesLimit: WHOLE_MINUTES, wholePopulation: false };
    if (!isDeepStrictEqual(planned, other)) {
      receipt.status = 'different';
      receipt.difference = { stage: 'population', candidateCount: other.count,
        firstDifferentRow: planned.rows.findIndex((row, index) => !isDeepStrictEqual(row, other.rows[index])) };
      return receipt;
    }
    const jobs = [];
    for (let ordinal = start; ordinal < receipt.partition.endExclusive; ordinal++) {
      const index = selection?.[ordinal] ?? ordinal;
      jobs.push({ index, cell: planned.rows[index] });
    }
    const outcome = await playRows({ rows: jobs, base: options.base, candidate: options.candidate,
      expires: Date.now() + WHOLE_MINUTES * MINUTE - (performance.now() - started), collect(result) {
        if (result.row) receipt.rows.push(result.row);
        receipt.transitions += result.transitions ?? 0;
        receipt.games += result.games ?? 0;
      } });
    receipt.rows.sort((a, b) => a.index - b.index);
    receipt.status = outcome.status;
    receipt.workers = outcome.workers;
    for (const field of ['reason', 'difference', 'failure']) if (outcome[field]) receipt[field] = outcome[field];
    receipt.partition.wholePopulation = receipt.status === 'equal' && !qualification && receipt.rows.length === count;
    if (receipt.partition.wholePopulation) {
      receipt.reach = summarizeReach(receipt.rows);
      if (receipt.reach.some(group => group.missing.length)) {
        receipt.status = 'incomplete';
        receipt.reason = 'tracked transitions missing for a game and seat count';
      }
    }
  } catch (error) {
    receipt.reason = error.message;
  } finally { receipt.minutes = (performance.now() - started) / MINUTE; }
  return receipt;
}

async function main(args) {
  let receipt;
  try {
    const { values, tokens } = parseArgs({ args, options: Object.fromEntries(
      ['base', 'candidate', 'size', 'partition'].map(name => [name, { type: 'string' }])), tokens: true });
    if (new Set(tokens.map(token => token.name)).size !== tokens.length) throw new Error('repeated comparison option');
    receipt = await compareForest(values);
  } catch (error) { receipt = { status: 'invalid-input', reason: error.message }; }
  console.log(JSON.stringify(receipt));
  console.error(`forest comparison: ${receipt.status}, partition ${receipt.partition?.number ?? '?'}/${receipt.partition?.total ?? '?'}, ${receipt.rows?.length ?? 0}/${receipt.population?.count ?? 0} cells, ${receipt.games ?? 0} finished games, ${receipt.transitions ?? 0} transitions, ${(receipt.minutes ?? 0).toFixed(3)} minutes`);
  if (receipt.reason) console.error(receipt.reason);
  return EXIT[receipt.status];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await main(process.argv.slice(2));
}

