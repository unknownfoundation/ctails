// A site's drawings: each an .svg file of its assets/drawings/, inlined as it stands. A drawing the code completes marks
// its places as {{slot}}; drawing() fills each from the values given and warns on a slot left empty. A site's
// lib/drawings.mjs calls drawingsIn() with its folder.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { warn } from './problems.mjs';

const SLOT = /\{\{(\w+)\}\}/g;
const SVG = '.svg';

function drawingsIn(dir) {
  const cache = new Map();
  const file = (name) => {
    if (!cache.has(name)) cache.set(name, readFileSync(join(dir, name + SVG), 'utf8').replace(/\n$/, ''));
    return cache.get(name);
  };
  const drawing = (name, slots = {}) => file(name)
    .replace(SLOT, (m, k) => (k in slots ? String(slots[k]) : (warn(`the drawing ${name} has no value for {{${k}}}`), m)));
  return { drawing, file };
}

export { drawingsIn, SVG };
