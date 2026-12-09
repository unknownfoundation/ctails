// Resolve logical source names so a moved file keeps its readers and build semantics.
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, readSourcePopulation } from '../build/places.mjs';
import { isRelativePath } from '../verify/build-distributions.mjs';

const MAP_FILE = 'scripts/repository/source-locations.json';
const SCHEMA_VERSION = 1;
const sourcesByRoot = new Map();
const BUILT_OUTPUT = /^src\/apps\/[^/]+\/dist(?:\/|$)/;

export function isAuthoredSource(path) {
  return path.startsWith('src/') && !BUILT_OUTPUT.test(path);
}

function readLocations(root) {
  const path = join(root, MAP_FILE);
  let map;
  try {
    map = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    // Small independent fixtures may supply source files without a repository map.
    if (error.code === 'ENOENT' && root !== ROOT) return new Map();
    throw new Error(`${path}: ${error.message}`, { cause: error });
  }
  if (map?.schemaVersion !== SCHEMA_VERSION || !map.moved || typeof map.moved !== 'object' || Array.isArray(map.moved)) {
    throw new Error(`${path}: invalid source locations schema`);
  }
  const entries = Object.entries(map.moved);
  const logicalByPhysical = new Map();
  for (const [index, [logical, physical]] of entries.entries()) {
    const description = `${JSON.stringify(logical)} → ${JSON.stringify(physical)}`;
    if (!isRelativePath(logical) || !isRelativePath(physical)) throw new Error(`${path}: invalid source path ${description}`);
    if (index && logical < entries[index - 1][0]) throw new Error(`${path}: unsorted logical paths: ${description} after ${entries[index - 1].join(' → ')}`);
    if (logicalByPhysical.has(physical)) throw new Error(`${path}: repeated physical path ${physical} for ${logicalByPhysical.get(physical)} and ${logical}`);
    logicalByPhysical.set(physical, logical);
  }
  return new Map(entries);
}

// An unmoved renderer owns its containing tree, even with linked scripts; a moved renderer uses the build's root.
export function resolveSourceRoot(url, logicalPath) {
  const physical = fileURLToPath(url);
  const suffix = '/' + logicalPath;
  return physical.endsWith(suffix) ? physical.slice(0, -suffix.length) : ROOT;
}

export function openSourceFiles(root = ROOT) {
  root = resolve(root);
  if (sourcesByRoot.has(root)) return sourcesByRoot.get(root);
  const moved = readLocations(root);
  const logicalByPhysical = new Map([...moved].map(([logical, physical]) => [physical, logical]));
  const reads = new Set();
  let population;

  function resolveLogicalPath(path) {
    const logical = isAbsolute(path) ? relative(root, path) : path;
    if (!isRelativePath(logical)) throw new Error(`invalid logical path: ${path}`);
    return logical;
  }

  function resolvePhysicalFile(path) {
    const logical = resolveLogicalPath(path);
    const physical = moved.get(logical) ?? logical;
    if (!moved.has(logical) && logicalByPhysical.has(logical)) {
      const owner = logicalByPhysical.get(logical);
      throw new Error(`${logical} is the new place of ${owner}; read it as ${owner}`);
    }
    return join(root, physical);
  }

  function exists(path) {
    return Boolean(statSync(resolvePhysicalFile(path), { throwIfNoEntry: false })?.isFile());
  }

  function locate(path) {
    const physical = resolvePhysicalFile(path);
    if (!statSync(physical, { throwIfNoEntry: false })?.isFile()) {
      const logical = resolveLogicalPath(path);
      throw new Error(`missing source file: ${path}${moved.has(logical) ? ` → ${moved.get(logical)}` : ''}`);
    }
    return physical;
  }

  function read(path, encoding) {
    locate(path);
    return readFile(path, encoding);
  }

  // Readers that diagnose filesystem failures retain the original filesystem error and its code.
  function readFile(path, encoding) {
    const contents = readFileSync(resolvePhysicalFile(path), encoding);
    recordRead(path);
    return contents;
  }

  function recordRead(path) {
    const logical = resolveLogicalPath(path);
    if (isAuthoredSource(logical)) reads.add(logical);
  }

  function countReads() {
    return reads.size;
  }

  function logicalPopulation() {
    if (population === undefined) population = readSourcePopulation(root);
    if (!population || !moved.size) return population;
    const files = new Set([...population.files].map(file => logicalByPhysical.get(file) ?? file));
    const directories = new Set(['.']);
    for (const file of files) for (let folder = posix.dirname(file); !directories.has(folder); folder = posix.dirname(folder)) directories.add(folder);
    return { files, directories };
  }

  // Directory entries retain logical names, including empty and nonregular entries in a fixture.
  function entries(folder) {
    const logical = isAbsolute(folder) ? relative(root, folder) : folder;
    const physical = join(root, logical);
    const members = new Map((lstatSync(physical, { throwIfNoEntry: false })?.isDirectory()
      ? readdirSync(physical, { withFileTypes: true }) : [])
      .filter(entry => !logicalByPhysical.has(posix.join(logical, entry.name))).map(entry => [entry.name, entry]));
    const prefix = logical ? logical + '/' : '';
    for (const path of moved.keys()) {
      if (!path.startsWith(prefix)) continue;
      const [name, ...children] = path.slice(prefix.length).split('/');
      const shape = children.length ? null : lstatSync(resolvePhysicalFile(path), { throwIfNoEntry: false });
      if (!children.length && !shape) locate(path);
      members.set(name, { name, isDirectory: () => Boolean(children.length || shape?.isDirectory()),
        isFile: () => Boolean(shape?.isFile()), isSymbolicLink: () => Boolean(shape?.isSymbolicLink()) });
    }
    return [...members.values()].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  }

  function list(folder) {
    const logical = resolveLogicalPath(folder);
    if (population === undefined) population = readSourcePopulation(root);
    const physicals = population ? population.files : new Set((statSync(join(root, logical), { throwIfNoEntry: false })?.isDirectory()
      ? readdirSync(join(root, logical), { withFileTypes: true }).filter(entry => !entry.isDirectory()).map(entry => posix.join(logical, entry.name)) : []));
    const members = new Set();
    for (const physical of physicals) {
      if (!logicalByPhysical.has(physical) && !moved.has(physical) && posix.dirname(physical) === logical && exists(physical)) members.add(physical);
    }
    for (const path of moved.keys()) if (posix.dirname(path) === logical) {
      locate(path);
      members.add(path);
    }
    return [...members].sort();
  }

  function hasPath(path) {
    const logical = resolveLogicalPath(path);
    return existsSync(resolvePhysicalFile(logical)) || [...moved.keys()].some(file => file.startsWith(logical + '/'));
  }

  function hasDirectory(path) {
    const logical = resolveLogicalPath(path);
    return Boolean(lstatSync(join(root, logical), { throwIfNoEntry: false })?.isDirectory()) ||
      [...moved.keys()].some(file => file.startsWith(logical + '/'));
  }

  function isRegularFile(path) {
    return Boolean(lstatSync(resolvePhysicalFile(path), { throwIfNoEntry: false })?.isFile());
  }

  function logicalPathForPhysical(path) {
    const physical = isAbsolute(path) ? relative(root, path) : path;
    return logicalByPhysical.get(physical) ?? physical;
  }

  function listFolders(folder, physicalFolders) {
    const prefix = resolveLogicalPath(folder) + '/';
    const folders = new Set(physicalFolders);
    for (const path of moved.keys()) {
      if (path.startsWith(prefix) && path.slice(prefix.length).includes('/')) {
        locate(path);
        folders.add(path.slice(prefix.length).split('/')[0]);
      }
    }
    return [...folders].sort();
  }

  // Relative module imports name physical neighbours; bundle order and allowed edges name logical neighbours.
  function resolveImportPath(file, specifier) {
    const physical = posix.join(posix.dirname(relative(root, locate(file))), specifier);
    return logicalByPhysical.get(physical) ?? (moved.has(physical) ? null : physical);
  }

  const sources = Object.freeze({ locate, exists, read, readFile, list, hasPath, listFolders, resolveImportPath,
    entries, logicalPopulation, recordRead, countReads, resolvePhysicalFile, hasDirectory, isRegularFile,
    logicalPathForPhysical });
  sourcesByRoot.set(root, sources);
  return sources;
}
