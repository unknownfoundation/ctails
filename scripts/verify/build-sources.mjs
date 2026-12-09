// Give each build an independent copy whose identity describes its actual inputs.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { readSourcePopulation, requireGitTree } from '../build/places.mjs';
import { isRelativePath } from './build-distributions.mjs';

function git(repository, args) {
  const result = spawnSync('git', ['-C', repository, ...args], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.error?.message ?? result.stderr.trim());
  return result.stdout.trim();
}

function isWithin(root, path) {
  const member = relative(root, path);
  return member !== '..' && !member.startsWith('..' + sep) && !isAbsolute(member);
}

function copyRevision(repository, revision, source, building) {
  const gitRoot = requireGitTree(repository);
  const commit = git(repository, ['rev-parse', '--verify', '--end-of-options', revision + '^{commit}']);
  const archive = join(building, 'source.tar');
  const prefix = git(repository, ['rev-parse', '--show-prefix']).replace(/\/$/, '');
  git(gitRoot, ['archive', '--output=' + archive, prefix ? commit + ':' + prefix : commit]);
  const unpacked = spawnSync('tar', ['-xf', archive, '-C', source], { encoding: 'utf8' });
  if (unpacked.status !== 0) throw new Error(unpacked.error?.message ?? unpacked.stderr.trim());
  return { revision: commit };
}

function validateManifestPath(path) {
  if (!isRelativePath(path) || path.split('/').some(segment => segment.toLowerCase() === '.git')) {
    throw new Error('unsafe manifest path: ' + JSON.stringify(path));
  }
}

function readManifest(manifestPath) {
  let document;
  try {
    document = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    throw new Error(manifestPath + ': ' + error.message);
  }
  if (document?.schemaVersion !== 1 || !Array.isArray(document.files)) throw new Error(manifestPath + ': invalid manifest schema');
  const files = new Map();
  let previous;
  for (const file of document.files) {
    const { path, sha256 } = file ?? {};
    validateManifestPath(path);
    if (files.has(path)) throw new Error(path + ': duplicate manifest path');
    if (previous !== undefined && previous > path) throw new Error(path + ': manifest paths must be sorted');
    if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) throw new Error(path + ': invalid manifest hash');
    files.set(path, sha256);
    previous = path;
  }
  return files;
}

function copySourcePopulation(tree, source, paths, { expectedHashes, strict = false } = {}) {
  const manifest = [];
  for (const path of [...paths].sort()) {
    if (strict) validateManifestPath(path);
    const absolute = join(tree, path);
    let stat;
    try {
      stat = lstatSync(absolute, { throwIfNoEntry: false });
      // Tracked descendants of a symbolic link belong to its target, not the tree.
      if (stat && dirname(absolute) !== realpathSync(dirname(absolute))) {
        if (strict) throw new Error(path + ': symbolic link in parent path');
        continue;
      }
    } catch (error) {
      if (error.code === 'ENOTDIR' && !strict) continue;
      throw error;
    }
    if (!stat) {
      if (strict) throw new Error(path + ': missing source file');
      continue;
    }
    if (!stat.isFile() && !stat.isSymbolicLink()) throw new Error(path + ': expected a file or symbolic link');
    if (strict && stat.isSymbolicLink() && !isWithin(tree, realpathSync(absolute))) throw new Error(path + ': symbolic link outside the source tree');
    const destination = join(source, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(absolute, destination, { verbatimSymlinks: true });
    const bytes = stat.isSymbolicLink() ? readlinkSync(destination) : readFileSync(destination);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (expectedHashes && sha256 !== expectedHashes.get(path)) throw new Error(path + ': manifest hash mismatch');
    manifest.push({ path, sha256 });
  }
  return { manifest };
}

function copyWorkingTree(tree, source, manifestPath) {
  const physicalTree = realpathSync(tree);
  if (manifestPath !== undefined) {
    const expectedHashes = readManifest(manifestPath);
    return copySourcePopulation(physicalTree, source, expectedHashes.keys(), { expectedHashes, strict: true });
  }
  const population = readSourcePopulation(physicalTree);
  if (!population) {
    requireGitTree(physicalTree);
    throw new Error('working tree has no Git population');
  }
  return copySourcePopulation(physicalTree, source, population.files);
}

function validateCleanRepository(repository) {
  if (git(repository, ['status', '--porcelain', '--untracked-files=all'])) throw new Error('repository must be clean');
  if (git(repository, ['ls-files', '-v', '-z']).split('\0').some(entry => /^[Sa-z]/.test(entry))) {
    throw new Error('repository must not have skip-worktree or assume-unchanged files');
  }
}

export function copyTrackedTree(repository, source) {
  const physicalTree = realpathSync(repository);
  requireGitTree(physicalTree);
  validateCleanRepository(physicalTree);
  const population = readSourcePopulation(physicalTree);
  if (!population) throw new Error('working tree has no Git population');
  mkdirSync(dirname(source), { recursive: true });
  mkdirSync(source);
  const identity = copySourcePopulation(physicalTree, source, population.files, { strict: true });
  validateSourceLinks(source);
  validateCleanRepository(physicalTree);
  return identity.manifest;
}

function* inspectSourceMembers(source, prefix = '') {
  for (const member of readdirSync(join(source, prefix), { withFileTypes: true })) {
    const path = prefix + member.name;
    if (member.isDirectory()) {
      yield path;
      yield* inspectSourceMembers(source, path + '/');
    } else {
      if (member.isSymbolicLink()) {
        if (!isWithin(source, realpathSync(join(source, path)))) throw new Error(path + ': symbolic link outside the build copy');
      } else if (!member.isFile()) throw new Error(path + ': expected a regular file');
      yield path;
    }
  }
}

function validateSourceLinks(source) {
  for (const _path of inspectSourceMembers(source)) {
    // Exhaust the walk to establish the invariant before publishing a manifest.
  }
}

export function copyBuildInputs(side, source, building) {
  const identity = side.revision ? copyRevision(side.repository, side.revision, source, building) : copyWorkingTree(side.tree, source, side.manifest);
  return { identity, sourcePaths: new Set(inspectSourceMembers(source)) };
}
