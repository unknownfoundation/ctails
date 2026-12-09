// Code files open with a header and keep imports and named constants in declaration order.
// The layout check (docs/repository/conventions.md, A code file): a code file that does not open on its header comment, an import
// after the first statement that is not one, a constant (UPPER_SNAKE) declared after the first function. Read at the
// file's own base indent, so a feature part (two spaces in, inside the bundle's one function) is read the same. Its
// unit is a code file; a run that reads none ends red.
//
//   node scripts/check/layout.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { ROOT, APPS, only, rel, read, walk, report } from './lib.mjs';

const CODE = /\.(m?js|py)$/;
const findings = [];
let filesRead = 0;

// a file's text with its block comments and Python's docstrings blanked line for line, so their inner lines are not
// read as statements
const blank = (s) => s.replace(/[^\n]/g, '');
const unblocked = (text, py) => (py ? text.replace(/("""|''')[\s\S]*?\1/g, blank) : text.replace(/\/\*[\s\S]*?\*\//g, blank));

function check(f) {
  const raw = read(f);
  filesRead++;
  const py = f.endsWith('.py');
  const first = raw.split('\n').find((l) => l.trim());
  if (!first || !(py ? /^\s*(#|"""|''')/.test(first) : /^\s*\/\//.test(first) || /^\s*\/\*/.test(first))) findings.push(`${rel(f)}: does not open on its header comment`);
  const lines = unblocked(raw, py).split('\n');
  const base = (lines.find((l) => l.trim() && !/^\s*(\/\/|#|\*|\/\*)/.test(l)) || '').match(/^\s*/)[0].length;
  let other = 0, fn = 0;
  lines.forEach((l, i) => {
    if (!l.trim() || /^\s*(\/\/|#|\*|\/\*|"""|''')/.test(l)) return;
    const ind = l.match(/^\s*/)[0].length;
    if (ind !== base) return;
    const t = l.trim();
    const isImport = py ? /^(import|from)\s/.test(t) : /^import\s/.test(t) || /require\(/.test(t);
    const isConst = py ? /^[A-Z][A-Z0-9_]*(\s*,\s*[A-Z][A-Z0-9_]*)*\s*(:[^=]+)?=/.test(t) : /^(export\s+)?(const|var|let)\s+[A-Z][A-Z0-9_]*\s*=/.test(t);
    const isFn = py ? /^(def|class)\s/.test(t) : /^(export\s+)?(async\s+)?function\s/.test(t);
    if (isImport && other) findings.push(`${rel(f)}:${i + 1}: an import after other statements`);
    if (!isImport && !/^['"]use strict/.test(t)) other++;
    if (isFn && !fn) fn = i + 1;
    if (isConst && fn) findings.push(`${rel(f)}:${i + 1}: a constant declared after the first function (line ${fn})`);
  });
}

for (const a of APPS) for (const f of walk(join(ROOT, 'src', a), (n) => CODE.test(n))) check(f);
if (!only) {
  for (const f of ['src/shared','src/family'].flatMap(folder => walk(join(ROOT, folder), n => CODE.test(n)))) check(f);
  for (const f of walk(join(ROOT, 'scripts'), (n) => CODE.test(n))) check(f);
  for (const f of walk(join(ROOT, 'tests'), (n) => CODE.test(n))) check(f);
}
report('layout', findings, [[filesRead, 'code files', 'no .mjs, .js or .py file in scope']]);
