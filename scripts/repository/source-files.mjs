// Resolve logical source names so a moved file keeps its readers and build semantics.
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PRODUCTS, ROOT, readSourcePopulation } from '../build/places.mjs';
import { isRelativePath } from '../verify/build-distributions.mjs';

const MAP_FILE = 'scripts/repository/source-locations.json';
const SCHEMA_VERSION = 1;
const sourcesByRoot = new Map();
const CODE_ROLES = Object.freeze(['build', 'components', 'consts', 'features', 'lib']);
const BUILT_OUTPUT = /^src\/apps\/[^/]+\/dist(?:\/|$)/;
const PHYSICAL_ROLES = new Map([
  ['views', 'components'], ['styles', 'components'],
  ['managers', 'features'], ['adapters', 'features'], ['interaction', 'features'], ['sound', 'features'],
  ['engine', 'lib'], ['chronology', 'lib'], ['reference', 'lib'],
]);

// The checks consume roles. Files with forwarding entries retain the roles under which they were published.
function sourceRolePath(owner, member) {
  const [folder, ...rest] = member.split('/');
  const domain = owner === 'shared' ? 'src/family' : posix.join('src/apps', owner);
  if (!rest.length && /\.m?js$/.test(member) && member !== 'build.mjs') return posix.join(domain, 'features', member);
  const role = folder === 'config' && /\.m?js$/.test(member) ? 'consts' : PHYSICAL_ROLES.get(folder);
  return role ? posix.join(domain, role, member) : posix.join(domain, member);
}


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
  const discovered = new Map();
  const physicalByRolePath = new Map();
  const selectedByFolder = new Map();
  const missingByFolder = new Map();
  const reads = new Set();
  const population = readSourcePopulation(root);

  function indexMember(index, logical) {
    for (let path = logical; path !== '.'; path = posix.dirname(path)) {
      const parent = posix.dirname(path);
      if (!index.has(parent)) index.set(parent, new Set());
      const names = index.get(parent);
      if (names.has(path)) break;
      names.add(path);
    }
  }

  function discoverOwner(owner) {
    const folder = posix.join('src', owner);
    function visit(directory) {
      for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
        const physical = posix.join(directory, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== 'dist' && (!population || population.directories.has(physical))) visit(physical);
          continue;
        }
        if (population && !population.files.has(physical)) continue;
        const forwarded = logicalByPhysical.get(physical);
        const logical = forwarded ?? sourceRolePath(owner, posix.relative(folder, physical));
        if (!forwarded && (moved.has(logical) || lstatSync(join(root, logical), { throwIfNoEntry: false }))) {
          throw new Error(`${physical}: source role path ${logical} is already occupied`);
        }
        discovered.set(physical, logical);
        if (!forwarded) physicalByRolePath.set(logical, physical);
        indexMember(selectedByFolder, logical);
      }
    }
    if (lstatSync(join(root, folder), { throwIfNoEntry: false })?.isDirectory()) visit(folder);
  }

  for (const owner of [...ALL_PRODUCTS, 'shared']) discoverOwner(owner);
  // A fixture may relocate a file outside the product and shared folders. Missing targets still belong to diagnostics.
  for (const [logical, physical] of moved) {
    if (discovered.has(physical)) continue;
    if (lstatSync(join(root, physical), { throwIfNoEntry: false })) {
      discovered.set(physical, logical);
      indexMember(selectedByFolder, logical);
    } else indexMember(missingByFolder, logical);
  }

  function resolveLogicalPath(path) {
    const logical = isAbsolute(path) ? relative(root, path) : path;
    if (!isRelativePath(logical)) throw new Error(`invalid logical path: ${path}`);
    return logical;
  }

  function resolvePhysicalFile(path) {
    const logical = resolveLogicalPath(path);
    const physical = moved.get(logical) ?? physicalByRolePath.get(logical) ?? logical;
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

  // Findings about a new source lead to the file the contributor can open.
  function showPhysicalSources(finding) {
    for (const [logical, physical] of physicalByRolePath) finding = finding.replaceAll(logical, () => physical);
    return finding;
  }

  function countReads() {
    return reads.size;
  }

  function logicalPopulation() {
    if (!population || !discovered.size) return population;
    const files = new Set([...population.files].map(file => discovered.get(file) ?? file));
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
      .filter(entry => !discovered.has(posix.join(logical, entry.name))).map(entry => [entry.name, entry]));
    const parent = logical || '.';
    for (const path of [...selectedByFolder.get(parent) ?? [], ...missingByFolder.get(parent) ?? []]) {
      const name = posix.basename(path);
      const directory = selectedByFolder.has(path) || missingByFolder.has(path);
      const shape = directory ? null : lstatSync(resolvePhysicalFile(path), { throwIfNoEntry: false });
      if (!directory && !shape) locate(path);
      members.set(name, { name, isDirectory: () => directory || Boolean(shape?.isDirectory()),
        isFile: () => Boolean(shape?.isFile()), isSymbolicLink: () => Boolean(shape?.isSymbolicLink()) });
    }
    return [...members.values()].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  }

  function list(folder) {
    const logical = resolveLogicalPath(folder);
    for (const path of selectedByFolder.get(logical) ?? []) if (moved.has(path)) locate(path);
    return entries(logical).filter(entry => !entry.isDirectory()).map(entry => posix.join(logical, entry.name))
      .filter(path => (!population || population.files.has(relative(root, resolvePhysicalFile(path)))) && exists(path));
  }

  function isTokenFile(path) {
    const logical = resolveLogicalPath(path);
    return logical.endsWith('.tokens.json') || physicalByRolePath.get(logical)?.endsWith('/styles/tokens.json') === true;
  }

  function listRoleFiles(folder) {
    const logical = resolveLogicalPath(folder);
    const files = list(logical);
    for (const [path, physical] of physicalByRolePath) {
      if (path.startsWith(logical + '/') && posix.dirname(path) !== logical &&
          (!population || population.files.has(physical))) files.push(path);
    }
    return files.sort();
  }

  function hasPath(path) {
    const logical = resolveLogicalPath(path);
    return existsSync(resolvePhysicalFile(logical)) || selectedByFolder.has(logical) || missingByFolder.has(logical);
  }

  function hasDirectory(path) {
    const logical = resolveLogicalPath(path);
    return Boolean(lstatSync(join(root, logical), { throwIfNoEntry: false })?.isDirectory()) ||
      selectedByFolder.has(logical) || missingByFolder.has(logical);
  }

  function isRegularFile(path) {
    return Boolean(lstatSync(resolvePhysicalFile(path), { throwIfNoEntry: false })?.isFile());
  }

  function logicalPathForPhysical(path) {
    const physical = isAbsolute(path) ? relative(root, path) : path;
    return discovered.get(physical) ?? logicalByPhysical.get(physical) ?? physical;
  }

  function listFolders(folder, physicalFolders) {
    const logical = resolveLogicalPath(folder);
    const folders = new Set(physicalFolders);
    if (missingByFolder.has(logical)) {
      for (const [path, physical] of moved) if (!discovered.has(physical) && path.startsWith(logical + '/')) locate(path);
    }
    for (const child of selectedByFolder.get(logical) ?? []) {
      if (selectedByFolder.has(child)) folders.add(posix.basename(child));
    }
    return [...folders].sort();
  }

  // Relative module imports name physical neighbours; bundle order and allowed edges name logical neighbours.
  function resolveImportPath(file, specifier) {
    const physical = posix.join(posix.dirname(relative(root, locate(file))), specifier);
    return moved.has(physical) && !logicalByPhysical.has(physical) ? null : logicalPathForPhysical(physical);
  }

  const sources = Object.freeze({ locate, exists, read, readFile, list, hasPath, listFolders, resolveImportPath,
    entries, codeRoles: CODE_ROLES, isTokenFile, listRoleFiles, showPhysicalSources, logicalPopulation, recordRead, countReads, resolvePhysicalFile, hasDirectory, isRegularFile,
    logicalPathForPhysical });
  sourcesByRoot.set(root, sources);
  return sources;
}
