// Where every build reads from: the site workspace root and the family's source folder. A site's
// lib/paths.mjs names its own folders and the addresses its pages write.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FAMILY_SRC = resolve(ROOT, 'src/family');

// Match the order in the family bar.
const PUBLIC_PRODUCTS = Object.freeze(['cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset']);

const ALL_PRODUCTS = Object.freeze([...PUBLIC_PRODUCTS, 'system'].sort());
const MAX_GIT_LIST_BYTES = 64 * 1024 * 1024;

// Resolve existing ancestors too, so a symlink cannot hide an output inside an input.
export function resolvePhysicalPath(path) {
  return existsSync(path) ? realpathSync(path) : join(resolvePhysicalPath(dirname(path)),basename(path));
}

export function foldersOverlap(first,second) {
  const a=resolvePhysicalPath(resolve(first)), b=resolvePhysicalPath(resolve(second));
  return a===b || a.startsWith(join(b,sep)) || b.startsWith(join(a,sep));
}

export function isIgnoredScratch(root, directory) {
  const path = relative(realpathSync(root), resolvePhysicalPath(resolve(directory)));
  if (!path || path === '..' || path.startsWith('..' + sep) || isAbsolute(path)) return false;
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
  const folder = join(root, 'src/apps');
  const apps = (existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : []).filter(entry => {
    if (!entry.isDirectory()) return false;
    const path = posix.join('src/apps', entry.name);
    if (!population || population.directories.has(path)) return true;
    // An unignored app may have only built output (which Git ignores).
    const result = spawnSync('git', ['-C', root, 'check-ignore', '-q', '--', path + '/'], { encoding: 'utf8' });
    if (result.status === 0) return false;
    if (result.status === 1) return true;
    throw new Error(result.error?.message ?? result.stderr.trim());
  }).map(entry => entry.name).sort();
  return sources ? sources.listFolders('src/apps', apps) : apps;
}

export { ROOT, FAMILY_SRC, PUBLIC_PRODUCTS, ALL_PRODUCTS };
