// Where every build reads from: the site workspace root and the family's source folder. A site's
// lib/paths.mjs names its own folders and the addresses its pages write.
import { existsSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FAMILY_SRC = resolve(ROOT, 'src/family');

// Match the order in the family bar.
const PUBLIC_PRODUCTS = Object.freeze(['cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset']);

const ALL_PRODUCTS = Object.freeze([...PUBLIC_PRODUCTS, 'system'].sort());

// Resolve existing ancestors too, so a symlink cannot hide an output inside an input.
function physical(path) {
  return existsSync(path) ? realpathSync(path) : join(physical(dirname(path)),basename(path));
}

export function foldersOverlap(first,second) {
  const a=physical(resolve(first)), b=physical(resolve(second));
  return a===b || a.startsWith(join(b,sep)) || b.startsWith(join(a,sep));
}

export { ROOT, FAMILY_SRC, PUBLIC_PRODUCTS, ALL_PRODUCTS };
