// The facts the sheets show, from content/: the four products and each one's set (products.json), the table of who
// has what (parts.json), the roles of the palettes and the pairs measured (roles.json, pairs.json), the motions
// (motions.json), the products' measures the words quote (figures.json), the samples the parts are drawn with
// (samples.json, each item marked "sample": true) and every sound of the family (sounds.json).
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { warn } from './problems.mjs';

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

const product = (id) => PRODUCTS.find((p) => p.id === id) || (warn('no product ' + id), PRODUCTS[0]);
const motion = (id) => MOTIONS.find((m) => m.id === id) || (warn('no motion ' + id), MOTIONS[0]);
const service = (id) => SAMPLES.services[id] || (warn('no sample service ' + id), Object.values(SAMPLES.services)[0]);
const entry = (id) => SAMPLES.entries[id] || (warn('no sample entry ' + id), Object.values(SAMPLES.entries)[0]);
// the products that have a part (a row of the table of who has what), in the bar's order
function has(part) {
  const row = PARTS.find((r) => r.id === part);
  if (!row) { warn('no part ' + part); return []; }
  return PRODUCTS.filter((p) => row.has[p.id] !== false);
}

export { sampleRef, PRODUCTS, PARTS, ROLES, PAIRS, MOTIONS, FIGURES, SAMPLES, SOUNDS, product, motion, service, entry, has };
