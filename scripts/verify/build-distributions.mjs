// Compare logical distribution IDs, not the paths a revision uses to deliver them.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, posix } from 'node:path';

const LEGACY_ROOTS = [
  { id: 'site', root: 'dist' },
  { id: 'cloudballoon', root: 'src/apps/cloudballoon/dist' },
  { id: 'cloudforest', root: 'src/apps/cloudforest/dist' },
  { id: 'cloudsoup', root: 'src/apps/cloudsoup/dist' },
  { id: 'cloudsunset', root: 'src/apps/cloudsunset/dist' },
  { id: 'system', root: 'src/apps/system/dist' },
];

export function isRelativePath(path) {
  return typeof path === 'string' && Boolean(path) && path !== '.' && path !== '..' &&
    path === posix.normalize(path) && !posix.isAbsolute(path) && !path.startsWith('../') &&
    !path.endsWith('/') && !path.includes('\\') && !path.includes('\0');
}

function validateDistributions(distributions) {
  if (!Array.isArray(distributions) || !distributions.length) throw new Error('descriptor must declare distributions');
  const ids = new Set();
  const roots = new Set();
  for (const distribution of distributions) {
    const { id, root } = distribution ?? {};
    if (typeof id !== 'string' || !id || ids.has(id) || !isRelativePath(root)) {
      throw new Error('invalid distribution declaration: ' + JSON.stringify(distribution));
    }
    if ([...roots].some(held => held === root || held.startsWith(root + '/') || root.startsWith(held + '/'))) {
      throw new Error('overlapping distribution roots: ' + root);
    }
    ids.add(id);
    roots.add(root);
  }
  return distributions.map(({ id, root }) => ({ id, root }));
}

export function readBuildLayout(source, mode, buildCommand) {
  const descriptorPath = join(source, 'build-descriptor.json');
  const stat = lstatSync(descriptorPath, { throwIfNoEntry: false });
  if (!stat) {
    if (!LEGACY_ROOTS.some(({ root }) => lstatSync(join(source, root), { throwIfNoEntry: false }))) {
      throw new Error('no build descriptor or legacy output');
    }
    const roots = LEGACY_ROOTS.filter(({ id, root }) => id !== 'system' ||
      lstatSync(join(source, root), { throwIfNoEntry: false }));
    return { layout: 'legacy', roots: roots.map(root => ({ ...root })) };
  }
  if (!stat.isFile()) throw new Error('build descriptor must be a regular file');
  const descriptor = JSON.parse(readFileSync(descriptorPath, 'utf8'));
  if (descriptor?.schemaVersion !== 1) throw new Error('unsupported build descriptor schema');
  if (descriptor.mode !== mode) throw new Error('build descriptor mode differs from requested mode');
  if (descriptor.buildCommand !== buildCommand) throw new Error('build descriptor command differs from actual command');
  return { layout: 'descriptor', roots: validateDistributions(descriptor.distributions) };
}

function inspectFiles(folder, distribution, missing) {
  const files = new Map();
  function inspect(path, member) {
    let stat;
    try {
      stat = lstatSync(path);
    } catch {
      missing.push({ distribution, path: member || null });
      return;
    }
    if (stat.isSymbolicLink()) throw new Error(path + ': symbolic link in build output');
    if (stat.isDirectory()) {
      let names;
      try {
        names = readdirSync(path);
      } catch {
        missing.push({ distribution, path: member || null });
        return;
      }
      for (const name of names.sort()) inspect(join(path, name), member ? member + '/' + name : name);
      return;
    }
    if (!member || !stat.isFile()) throw new Error(path + ': expected a distribution directory or regular file');
    try {
      files.set(member, createHash('sha256').update(readFileSync(path)).digest('hex'));
    } catch {
      missing.push({ distribution, path: member });
    }
  }
  inspect(folder, '');
  return files;
}

export function readDistributions(source, roots, sourcePaths, missing) {
  const distributions = new Map();
  for (const { id, root } of roots) {
    if (sourcePaths.has(root)) throw new Error(root + ': output present before build');
    const folder = join(source, root);
    let physical;
    try {
      physical = realpathSync(folder);
    } catch (error) {
      if (lstatSync(folder, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(root + ': symbolic link in build output');
      missing.push({ distribution: id, path: null });
      continue;
    }
    if (physical !== folder) throw new Error(root + ': symbolic link in distribution path');
    distributions.set(id, inspectFiles(folder, id, missing));
  }
  return distributions;
}

export function compareDistributions(base, candidate, result) {
  for (const distribution of [...new Set([...base.keys(), ...candidate.keys()])].sort()) {
    if (!base.has(distribution)) result.added.push({ distribution, path: null });
    else if (!candidate.has(distribution)) result.removed.push({ distribution, path: null });
    else {
      const held = base.get(distribution), built = candidate.get(distribution);
      for (const path of [...new Set([...held.keys(), ...built.keys()])].sort()) {
        const member = { distribution, path };
        if (!held.has(path)) result.added.push(member);
        else if (!built.has(path)) result.removed.push(member);
        else if (held.get(path) !== built.get(path)) result.changed.push(member);
      }
    }
  }
}
