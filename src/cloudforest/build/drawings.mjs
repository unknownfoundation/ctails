// The pages' drawings: each an .svg file of assets/drawings/, inlined as it stands, its {{slot}} places filled
// (scripts/build/drawings.mjs). use() is the drawing of the sprite's symbol used by reference (use.svg): the symbol's
// id and the place's attributes.
import { join } from 'node:path';
import { drawingsIn } from '../../../scripts/build/drawings.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';

const DIR = join(APP, 'assets', 'drawings');
const HIDDEN = ' aria-hidden="true"';
const UNFOCUSED = ' focusable="false"';
const END_DRAWINGS = ['place-animal.svg','place-fireflies.svg','place-head.svg','place-star.svg','place-stump.svg','place-use.svg'];

const { drawing, file } = drawingsIn(DIR, SOURCE_ROOT);

// `cls` the <svg>'s class, if any; `more` what follows aria-hidden ('focusable' for focusable="false", or any text)
function use(ref, cls, more = '') {
  const tail = more === 'focusable' ? UNFOCUSED : more;
  return drawing('use', { ref, attrs: (cls ? ` class="${cls}"` : '') + HIDDEN + tail });
}

// the drawings the script completes, as their files stand, their places left for it: the end's figures (place-*.svg)
function scriptDrawings() {
  return Object.fromEntries(END_DRAWINGS.map(filename => filename.replace(/\.svg$/, '')).map(name => [name,file(name)]));
}

export { drawing, use, scriptDrawings };
