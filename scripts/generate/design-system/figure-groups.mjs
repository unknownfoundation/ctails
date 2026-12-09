// Include transitive SVG references in the order of the source drawing.
const DEFS_OPEN = '<defs>';
const DEFS_CLOSE = '</defs>';

// the top-level elements of the family's <defs>, each with its id, in the file's order
function readFigureGroups(source) {
  const svg = source.replace(/<!--[\s\S]*?-->/g, '');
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
export function selectFigures(markup, source) {
  const all = readFigureGroups(source), wanted = new Set();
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
