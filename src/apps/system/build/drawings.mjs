// The sheets' drawings: each an .svg file of assets/drawings/, inlined as it stands; a drawing the code completes marks
// its places as {{slot}}, and drawing() fills each from the values given, warning on a slot left empty. The animals
// whole are the family's (src/family/assets/animals/figures.svg): figures() gives the groups of its <defs> that a
// page's drawings use, as they stand, its comments and blank lines left out (a group no drawing uses is left out too:
// the browser draws the page a shade apart where the sprite carries more).
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { drawingsIn } from '../../../../scripts/build/drawings.mjs';
import { SOURCE_ROOT, APP, FAMILY_SRC } from './paths.mjs';

const FIGURES = join(FAMILY_SRC, 'assets', 'animals', 'figures.svg');
const DEFS_OPEN = '<defs>';
const DEFS_CLOSE = '</defs>';

const { drawing } = drawingsIn(join(APP, 'assets', 'drawings'), SOURCE_ROOT);

// the top-level elements of the family's <defs>, each with its id, in the file's order
function groups() {
  const svg = openSourceFiles().read(FIGURES, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const defs = svg.slice(svg.indexOf(DEFS_OPEN) + DEFS_OPEN.length, svg.indexOf(DEFS_CLOSE));
  const out = []; let depth = 0, start = -1;
  for (const m of defs.matchAll(/<(\/?)([\w-]+)[^>]*?(\/?)>/g)) {
    const [, closing, , selfClosing] = m;
    if (!closing && depth === 0) start = m.index;
    if (!closing && !selfClosing) depth++;
    if (closing) depth--;
    if (depth === 0 && start >= 0) {
      const text = defs.slice(start, m.index + m[0].length);
      out.push({ id: (/ id="([^"]+)"/.exec(text) || [])[1], text: text.split('\n').map((l) => l.trim()).filter(Boolean).join('\n') });
      start = -1;
    }
  }
  return out;
}
// the family's animals whole that a page's drawings use: the groups they name, and the groups those name in turn
function figures(markup) {
  const all = groups(), wanted = new Set();
  const refs = (text) => [...text.matchAll(/(?:href="#|url\(#)([\w-]+)/g)].map((m) => m[1]);
  const queue = refs(markup);
  while (queue.length) {
    const id = queue.shift();
    if (wanted.has(id)) continue;
    const g = all.find((x) => x.id === id);
    if (!g) continue;
    wanted.add(id);
    queue.push(...refs(g.text));
  }
  return all.filter((g) => wanted.has(g.id)).map((g) => g.text).join('\n');
}

export { drawing, figures };
