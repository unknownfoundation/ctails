// Index every delivered file in the assembled and standalone builds.
//   node scripts/test/build-golden.mjs <save|strict|report>
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PRODUCTS, ROOT } from '../build/places.mjs';

export const distributionRoots = Object.freeze({
  site: 'dist',
  ...Object.fromEntries(ALL_PRODUCTS.map(product => [product, 'src/apps/' + product + '/dist'])),
});
const goldenPath = 'reports/build-golden/golden.json';
const comparePath = (left, right) => left < right ? -1 : left > right ? 1 : 0;
const memberKey = ({ distribution, path }) => distribution + '/' + path;

function inspectFile(root, distribution, path) {
  const absolute = join(root, path);
  const stat = lstatSync(absolute);
  if (stat.isSymbolicLink()) throw new Error(path + ': symbolic link in build output');
  if (stat.isDirectory()) {
    return readdirSync(absolute).flatMap(name => inspectFile(root, distribution, path ? path + '/' + name : name));
  }
  if (!stat.isFile()) throw new Error(path + ': expected a regular file');
  return [{ distribution, path, type: 'file', sha256: createHash('sha256').update(readFileSync(absolute)).digest('hex') }];
}

function builtFiles(root, saving, roots) {
  const physicalRoot = realpathSync(root);
  return Object.entries(roots).flatMap(([distribution, folder]) => {
    const path = join(physicalRoot, folder);
    if (!lstatSync(path, { throwIfNoEntry: false }) && !saving) return [];
    const physical = realpathSync(path);
    if (!physical.startsWith(physicalRoot + sep) || path !== physical) {
      throw new Error(folder + ': symbolic link or path outside the build root');
    }
    if (!lstatSync(path).isDirectory()) throw new Error(folder + ': expected a distribution directory');
    const files = inspectFile(physical, distribution, '');
    if (saving && !files.length) throw new Error(folder + ': empty distribution');
    return files;
  }).sort((left, right) => comparePath(memberKey(left), memberKey(right)));
}

function validateGolden(golden) {
  const { revision, files } = golden;
  if (typeof revision !== 'string' || !revision || !Array.isArray(files) || !files.length) {
    throw new Error('invalid build golden: expected a revision and files');
  }
  let previous = '';
  const covered = new Set();
  for (const { distribution, path, type, sha256 } of files) {
    if (!Object.hasOwn(distributionRoots, distribution) || typeof path !== 'string' || !path ||
        path !== posix.normalize(path) || path.endsWith('/') || path.includes('\\') ||
        posix.isAbsolute(path) || path === '.' || path === '..' || path.startsWith('../') ||
        memberKey({ distribution, path }) <= previous || type !== 'file' || !/^[a-f\d]{64}$/.test(sha256)) {
      throw new Error('invalid build golden entry: ' + path);
    }
    covered.add(distribution);
    previous = memberKey({ distribution, path });
  }
  if (covered.size !== Object.keys(distributionRoots).length) throw new Error('invalid build golden: missing distribution files');
}

export function saveGolden(root, revision, builtRoot = root) {
  const golden = { revision, files: builtFiles(builtRoot, true, distributionRoots) };
  validateGolden(golden);
  const output = join(root, goldenPath);
  mkdirSync(dirname(output), { recursive: true });
  const scratch = mkdtempSync(join(dirname(output), 'save-'));
  try {
    const next = join(scratch, 'golden.json');
    writeFileSync(next, JSON.stringify(golden, null, 2) + '\n');
    renameSync(next, output);
  } finally {
    rmSync(scratch, { recursive: true });
  }
  return golden;
}

export function compareGolden(root, golden, roots = distributionRoots) {
  validateGolden(golden);
  const held = new Map(golden.files.map(file => [memberKey(file), file.sha256]));
  const built = new Map(builtFiles(root, false, roots).map(file => [memberKey(file), file.sha256]));
  return [...new Set([...held.keys(), ...built.keys()])].sort(comparePath).flatMap(path => {
    if (!held.has(path)) return [{ path, change: 'added' }];
    if (!built.has(path)) return [{ path, change: 'removed' }];
    if (built.get(path) !== held.get(path)) return [{ path, change: 'changed' }];
    return [];
  });
}

function git(args, cwd = ROOT) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr.trim());
  return result.stdout.trim();
}

function saveAcceptedBuild(revision) {
  const scratch = mkdtempSync(join(tmpdir(), 'accepted-build-'));
  try {
    const source = join(scratch, 'source');
    const archive = join(scratch, 'source.tar');
    mkdirSync(source);
    const prefix = git(['rev-parse', '--show-prefix']).replace(/\/$/, '');
    const repository = git(['rev-parse', '--show-toplevel']);
    git(['archive', '--output=' + archive, prefix ? revision + ':' + prefix : revision], repository);
    const extracted = spawnSync('tar', ['-xf', archive, '-C', source], { stdio: 'inherit' });
    if (extracted.status !== 0) throw new Error(extracted.error?.message ?? 'could not unpack the accepted sources');
    const build = spawnSync('npm', ['run', '--silent', 'build'], { cwd: source, stdio: 'inherit' });
    if (build.status !== 0) throw new Error(build.error?.message ?? 'build failed');
    if (git(['rev-parse', 'HEAD']) !== revision || git(['status', '--porcelain', '--untracked-files=no'])) {
      throw new Error('accepted sources changed during the build');
    }
    return saveGolden(ROOT, revision, source);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function main(args) {
  const [action] = args;
  if (args.length !== 1 || !['save', 'strict', 'report'].includes(action)) {
    console.error('usage: node scripts/test/build-golden.mjs <save|strict|report>');
    return 2;
  }
  try {
    if (action === 'save') {
      if (git(['status', '--porcelain', '--untracked-files=no'])) throw new Error('commit the accepted sources before saving');
      const revision = git(['rev-parse', 'HEAD']);
      const golden = saveAcceptedBuild(revision);
      console.log(`build: ${golden.files.length} files saved for the golden of ${revision}`);
      return 0;
    }
    let golden;
    try {
      golden = JSON.parse(readFileSync(join(ROOT, goldenPath), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      console.log('build: no golden saved');
      return Number(action === 'strict');
    }
    const differences = compareGolden(ROOT, golden);
    if (action === 'strict') {
      for (const { change, path } of differences) console.log(`${change}: ${path}`);
    }
    console.log(`build: ${differences.length} files differ from the golden of ${golden.revision}`);
    return Number(action === 'strict' && differences.length > 0);
  } catch (error) {
    console.error('build golden: ' + error.message);
    return 1;
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
