// The facts the sheets show, from content/: the four products and each one's set (products.json), the table of who
// has what (parts.json), the roles of the palettes and the pairs measured (roles.json, pairs.json), the motions
// (motions.json), the products' measures the words quote (figures.json), the samples the parts are drawn with
// (samples.json, each item marked "sample": true) and every sound of the family (sounds.json).
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from './paths.mjs';

const read = (name) => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'content', name), 'utf8'));
const PRODUCTS = read('products.json');
const PARTS = read('parts.json');
const ROLES = read('roles.json');
const PAIRS = read('pairs.json');
const MOTIONS = read('motions.json');
const FIGURES = read('figures.json');
const SAMPLES = read('samples.json');
const SOUNDS = read('sounds.json');

// Keep the source path with the record even when a component selects or reorders the samples.
const samplePaths = new WeakMap();
function indexSamples(record, path) {
  samplePaths.set(record, path);
  for (const [key, child] of Object.entries(record)) {
    if (child && typeof child === 'object') indexSamples(child, Array.isArray(record) ? path + '[' + key + ']' : (path ? path + '.' : '') + key);
  }
}
indexSamples(SAMPLES, '');
function sampleRef(record, field) {
  const path = samplePaths.get(record);
  if (path === undefined) throw new Error('no source path for sample ' + field);
  return 'samples.json#' + path + '.' + field;
}

export { sampleRef, PRODUCTS, PARTS, ROLES, PAIRS, MOTIONS, FIGURES, SAMPLES, SOUNDS };
