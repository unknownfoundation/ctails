// Materialize a clean tracked tree and record the hashes of its copied inputs.
import { lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { foldersOverlap, validateOutputLocation, resolvePhysicalPath } from '../build/places.mjs';
import { copyTrackedTree } from './build-sources.mjs';

const REFUSAL_EXIT = 3;

function parseOptions(args) {
  const options = {};
  for (const arg of args) {
    const option = /^--(repository|destination|manifest)=(.+)$/.exec(arg);
    if (!option || Object.hasOwn(options, option[1])) throw new Error('invalid copy option: ' + arg);
    options[option[1]] = option[2];
  }
  for (const name of ['repository', 'destination', 'manifest']) {
    if (!options[name] || !isAbsolute(options[name])) throw new Error(name + ' must be absolute');
  }
  return options;
}

try {
  const { repository, destination, manifest } = parseOptions(process.argv.slice(2));
  if (lstatSync(destination, { throwIfNoEntry: false })) throw new Error('destination already exists: ' + destination);
  if (lstatSync(manifest, { throwIfNoEntry: false })) throw new Error('manifest already exists: ' + manifest);
  validateOutputLocation(destination, [repository]);
  validateOutputLocation(manifest, [repository]);
  if (foldersOverlap(destination, manifest)) throw new Error('manifest must be separate from the copied tree: ' + manifest);
  const physicalDestination = resolvePhysicalPath(destination);
  const files = copyTrackedTree(repository, physicalDestination);
  mkdirSync(dirname(manifest), { recursive: true });
  writeFileSync(manifest, JSON.stringify({ schemaVersion: 1, files }, null, 2) + '\n', { flag: 'wx' });
  console.log('copy-tracked-tree: ' + files.length + ' files, manifest ' + manifest);
} catch (error) {
  console.error('copy-tracked-tree: ' + error.message);
  process.exitCode = REFUSAL_EXIT;
}
