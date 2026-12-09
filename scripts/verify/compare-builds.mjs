// Prove delivered byte equality with fresh builds of independently identified sources.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireBuildManifest, validateOutputLocation, ROOT } from '../build/places.mjs';
import { reviewBuildEnvironment, REVIEW_MODE_VARIABLE, REVIEW_MODE_ENABLED } from '../build/review-addresses.mjs';
import { copyBuildInputs } from './build-sources.mjs';
import { compareDistributions, readBuildLayout, readDistributions } from './build-distributions.mjs';

const BUILD_COMMAND = 'npm run build';
const EXIT_CODES = { equal: 0, different: 1, incomplete: 2, 'invalid-input': 3 };
const DEFAULT_RECEIPT = 'reports/compare-builds/receipt.json';

function validateSide(side, allowTree) {
  if (!side || typeof side.repository !== 'string' || !isAbsolute(side.repository)) throw new Error('repository must be absolute');
  if (typeof side.revision === 'string' && side.revision && side.tree === undefined && side.manifest === undefined) return;
  if (allowTree && typeof side.tree === 'string' && isAbsolute(side.tree) && side.revision === undefined &&
      (side.manifest === undefined || (typeof side.manifest === 'string' && isAbsolute(side.manifest)))) return;
  throw new Error('expected a revision or an absolute candidate tree');
}

function validateScratch(scratch, sides) {
  if (typeof scratch !== 'string' || !isAbsolute(scratch)) throw new Error('scratch must be absolute');
  validateOutputLocation(scratch, sides.flatMap(side => [side.repository, side.tree].filter(Boolean)));
}

function readBuildEnvironment(mode) {
  const environment = {};
  if (mode === 'review') environment[REVIEW_MODE_VARIABLE] = REVIEW_MODE_ENABLED;
  for (const name of ['SITE_BUILD_DATE', 'SITE_BUILD_COMMIT']) {
    if (process.env[name] !== undefined) environment[name] = process.env[name];
  }
  return environment;
}

function buildSide(side, receipt, scratch, mode, missing) {
  const workspace = mkdtempSync(join(scratch, 'build-'));
  try {
    const source = join(workspace, 'source');
    const temporary = join(workspace, 'temporary');
    mkdirSync(source);
    mkdirSync(temporary);
    const { identity, sourcePaths } = copyBuildInputs(side, source, workspace);
    receipt.identity = identity;
    if (sourcePaths.has('build-descriptor.json')) throw new Error('build descriptor present before build');
    const environment = { ...reviewBuildEnvironment(process.env, { reviewAddresses: mode === 'review' }),
      TMPDIR: temporary, TMP: temporary, TEMP: temporary,
      npm_config_cache: join(workspace, 'npm-cache'), npm_config_update_notifier: 'false' };
    Object.assign(environment, receipt.environment);
    requireBuildManifest(source);
    const build = spawnSync('npm', ['run', 'build'], { cwd: source, env: environment, stdio: 'inherit' });
    receipt.buildExit = build.status;
    if (build.status !== 0) throw new Error(build.error?.message ?? 'build failed: ' + (build.status ?? build.signal));
    const { layout, roots } = readBuildLayout(source, mode, BUILD_COMMAND);
    receipt.layout = layout;
    receipt.roots = [...roots].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return readDistributions(source, roots, sourcePaths, missing);
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

function createSideReceipt(environment) {
  return { identity: null, buildCommand: BUILD_COMMAND, environment, node: process.version, buildExit: null, layout: null, roots: [] };
}

export function compareBuilds({ base, candidate, mode, scratch, receipt }) {
  const environment = readBuildEnvironment(mode);
  const result = { schemaVersion: 1, status: 'invalid-input', mode,
    base: createSideReceipt(environment), candidate: createSideReceipt(environment),
    added: [], removed: [], changed: [], missing: [], refusals: [] };
  try {
    if (!['ordinary', 'review'].includes(mode)) throw new Error('expected ordinary or review mode');
    validateSide(base, false);
    validateSide(candidate, true);
    validateScratch(scratch, [base, candidate]);
    mkdirSync(scratch, { recursive: true });
    scratch = realpathSync(scratch);
  } catch (error) {
    result.refusals.push({ side: 'both', reason: error.message });
  }
  if (!result.refusals.length) {
    const distributions = {};
    for (const [name, side] of Object.entries({ base, candidate })) {
      try {
        distributions[name] = buildSide(side, result[name], scratch, mode, result.missing);
      } catch (error) {
        result.refusals.push({ side: name, reason: error.message });
      }
    }
    if (!result.refusals.length) {
      if (result.missing.length) result.status = 'incomplete';
      else {
        compareDistributions(distributions.base, distributions.candidate, result);
        result.status = result.added.length || result.removed.length || result.changed.length ? 'different' : 'equal';
      }
    }
  }
  const output = receipt ?? join(base.repository, DEFAULT_RECEIPT);
  if (typeof output !== 'string' || !isAbsolute(output)) throw new Error('receipt must be absolute');
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  return result;
}

function parseOptions(args) {
  const options = {};
  for (const arg of args) {
    const option = /^--(base|candidate|candidate-tree|candidate-manifest|repository|mode|scratch|receipt)=(.+)$/.exec(arg);
    if (!option || Object.hasOwn(options, option[1])) throw new Error('invalid comparison option: ' + arg);
    options[option[1]] = option[2];
  }
  if (!options.base || Boolean(options.candidate) === Boolean(options['candidate-tree']) || !options.mode || !options.scratch ||
      (options['candidate-manifest'] && !options['candidate-tree'])) {
    throw new Error('usage: compare-builds --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder> [--candidate-manifest=<absolute file>]) --mode=ordinary|review --scratch=<absolute folder> [--repository=<absolute folder>] [--receipt=<absolute file>]');
  }
  const repository = options.repository ?? ROOT;
  return { base: { repository, revision: options.base },
    candidate: options.candidate ? { repository, revision: options.candidate } : { repository, tree: options['candidate-tree'], manifest: options['candidate-manifest'] },
    mode: options.mode, scratch: options.scratch, receipt: options.receipt };
}

function main(args) {
  try {
    const result = compareBuilds(parseOptions(args));
    for (const { side, reason } of result.refusals) console.error(`${side}: ${reason}`);
    console.log(`build comparison: ${result.status}; ${result.added.length} added, ${result.removed.length} removed, ${result.changed.length} changed, ${result.missing.length} missing, ${result.refusals.length} refusals`);
    return EXIT_CODES[result.status];
  } catch (error) {
    console.error('build comparison: ' + error.message);
    return EXIT_CODES['invalid-input'];
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
