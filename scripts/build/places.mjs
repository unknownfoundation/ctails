// Where every build reads from: the site workspace root and the family's source folder. A site's
// lib/paths.mjs names its own folders and the addresses its pages write.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FAMILY_SRC = resolve(ROOT, 'src/shared');

// Match the order in the family bar.
const PUBLIC_PRODUCTS = Object.freeze(['cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset']);

const ALL_PRODUCTS = Object.freeze([...PUBLIC_PRODUCTS].sort());
const MAX_GIT_LIST_BYTES = 64 * 1024 * 1024;

// Resolve existing ancestors too, so a symlink cannot hide an output inside an input.
export function resolvePhysicalPath(path) {
  return existsSync(path) ? realpathSync(path) : join(resolvePhysicalPath(dirname(path)),basename(path));
}

export function foldersOverlap(first,second) {
  const a=resolvePhysicalPath(resolve(first)), b=resolvePhysicalPath(resolve(second));
  return a===b || a.startsWith(join(b,sep)) || b.startsWith(join(a,sep));
}

function inspectGitTree(root) {
  const physicalRoot = realpathSync(root);
  const options = { cwd: physicalRoot, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' }, maxBuffer: MAX_GIT_LIST_BYTES };
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], options);
  if (top.status !== 0) {
    if (top.stderr?.startsWith('fatal: not a git repository')) return { repository: null, isTracked: false };
    throw new Error(top.error?.message ?? top.stderr.trim());
  }
  const repository = realpathSync(top.stdout.trim());
  if (repository === physicalRoot) return { repository, isTracked: true };
  const indexed = spawnSync('git', ['ls-files', '-z', '--cached', '--', '.'], options);
  if (indexed.status !== 0) throw new Error(indexed.error?.message ?? indexed.stderr.trim());
  return { repository, isTracked: indexed.stdout.length > 0 };
}

export function requireGitTree(root) {
  const { repository, isTracked } = inspectGitTree(root);
  if (!isTracked) {
    throw new Error(root + ': not a Git working tree' + (repository ? '; untracked by enclosing repository ' + repository : ''));
  }
  return repository;
}

export function hasGitTree(root) {
  return inspectGitTree(root).isTracked;
}

export function requireBuildManifest(root) {
  const manifest = join(root, 'package.json');
  // npm searches ancestors when an input copy has no manifest of its own.
  if (!statSync(manifest, { throwIfNoEntry: false })?.isFile()) throw new Error(manifest + ': missing build manifest');
}

export function isIgnoredScratch(root, directory) {
  const path = relative(realpathSync(root), resolvePhysicalPath(resolve(directory)));
  if (!path || path === '..' || path.startsWith('..' + sep) || isAbsolute(path)) return false;
  // A source copy has no index of its own; its conventional scratch folder stays local.
  if (!hasGitTree(root)) return path === '.tmp' || path.startsWith('.tmp' + sep);
  const ignored = spawnSync('git', ['check-ignore', '-q', '--', path + sep], { cwd: root, encoding: 'utf8' });
  if (ignored.status !== 0) return false;
  const indexed = spawnSync('git', ['ls-files', '-z', '--', path], { cwd: root, encoding: 'utf8' });
  return indexed.status === 0 && indexed.stdout.length === 0;
}

export function validateOutputLocation(path, repositories) {
  const roots = new Set([ROOT, ...repositories]);
  for (const repository of roots) {
    if (foldersOverlap(path, repository) && !isIgnoredScratch(repository, path)) {
      throw new Error('output must be Git-ignored and outside tracked files: ' + path);
    }
  }
  const temporaryFolders = [process.env.TMPDIR, tmpdir(), '/tmp'].filter(Boolean);
  if (temporaryFolders.some(folder => foldersOverlap(path, folder)) &&
      ![...roots].some(repository => isIgnoredScratch(repository, path))) {
    throw new Error('output must be separate from the system temporary folder: ' + path);
  }
}

export function resolveScratchParent(root, environment = process.env) {
  const directory = environment.TMPDIR && isIgnoredScratch(root, environment.TMPDIR)
    ? resolve(environment.TMPDIR) : join(root, '.tmp/scratch');
  mkdirSync(directory, { recursive: true });
  return directory;
}

export function readSourcePopulation(root) {
  // An independent source copy without its own Git index supplies its population through its own files.
  if (!existsSync(join(root, '.git'))) return null;
  requireGitTree(root);
  const result = spawnSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8', maxBuffer: MAX_GIT_LIST_BYTES });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr.trim());
  const files = new Set(result.stdout.split('\0').filter(Boolean));
  const directories = new Set(['.']);
  for (const file of files) {
    for (let directory = posix.dirname(file); !directories.has(directory); directory = posix.dirname(directory)) {
      directories.add(directory);
    }
  }
  return { files, directories };
}

// App discovery follows the same source population as the file walk.
export function readApps(root, population = readSourcePopulation(root), sources) {
  const apps = ['src', 'data'].flatMap(domain => {
    const folder = join(root, domain);
    return (existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : []).filter(entry => {
    if (!entry.isDirectory() || ['apps', 'shared', 'family'].includes(entry.name)) return false;
    const path = posix.join(domain, entry.name);
    if (!population || population.directories.has(path)) return true;
    // An unignored app may have only built output (which Git ignores).
    const result = spawnSync('git', ['-C', root, 'check-ignore', '-q', '--', path + '/'], { encoding: 'utf8' });
    if (result.status === 0) return false;
    if (result.status === 1) return true;
    throw new Error(result.error?.message ?? result.stderr.trim());
    }).map(entry => entry.name);
  });
  const outputs = join(root, 'src/apps');
  const built = existsSync(outputs) ? readdirSync(outputs, { withFileTypes: true }).filter(entry => entry.isDirectory() && existsSync(join(outputs, entry.name, 'dist')) &&
      (!population || apps.includes(entry.name) || !existsSync(join(root, 'src', entry.name)))).map(entry => entry.name) : [];
  return [...new Set([...apps, ...built])].sort();
}

export { ROOT, FAMILY_SRC, PUBLIC_PRODUCTS, ALL_PRODUCTS };
