// Styles use tokens for measured values and scripts use named constants for numbers outside the allowed forms.
// The magic values check: in a component's or the family's stylesheet, a length, duration, angle or colour written raw
// instead of a token; in a site's script or template, the family's features, the tests and the scripts, a number other
// than 0, 1, -1 or 2 that is not a named constant's value. Not counted: a media query's condition, 0, 100% / 50% of a
// box, 100 of the window (100vh, 100vw and their small and dynamic forms: the whole window, as 100% is the whole box),
// `* 1em`, which only gives a token's number its unit, and what a string or a regular expression holds. Tokens files,
// the bundles, the built pages and Node test suites with literal assertions (tests/unit/ and tests/table/) are not
// read. Its unit is a stylesheet or a script; a run that reads none ends red.
//
//   node scripts/check/magic.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { ROOT, APPS, only, rel, read, walk, report, walkAppCode } from './lib.mjs';

const RAW_CSS = /(?<![\w.#-])(-?\d*\.?\d+)(px|rem|em|ms|s|deg|vh|vw|ch)(?![\w-])|#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;
const ALLOWED_NUMBERS = new Set(['0', '1', '-1', '2']);
const WHOLE_WINDOW = /^100(s|d|l)?v[hw]$/;
// Skip escaped characters as a unit so a failed match does not retry them as separate characters.
const STRING = /(['"`])(?:\\.|(?!\1|\\).)*\1/g;
const REGEX = /(^|[=(,:[!&|?{};]|\breturn)(\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\\\]\n])*\]|[^/\\[\n])+\/[dgimsuvy]*/g;
const NAMED = /^\s*(export\s+)?(const|var|let)\s+([A-Z][A-Z0-9_]*|\[\s*[A-Z][A-Z0-9_]*(\s*,\s*[A-Z][A-Z0-9_]*)*\s*\])\s*=/;
const findings = [];
let filesRead = 0;

function css(f) {
  filesRead++;
  const text = read(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  text.split('\n').forEach((l, i) => {
    if (/^\s*@(media|container|supports)\b/.test(l)) return;
    const body = l.replace(/@(media|container|supports)[^{]*\{/g, '');
    for (const m of body.matchAll(RAW_CSS)) {
      if (m[1] === '0') continue;
      if (m[0] === '1em' && /\*\s*$/.test(body.slice(0, m.index))) continue;
      if (WHOLE_WINDOW.test(m[0])) continue;
      findings.push(`${rel(f)}:${i + 1}: raw "${m[0]}"`);
    }
  });
}
// a script's numbers: comments, strings and regular expressions blanked, a named constant's line passed
function js(f) {
  filesRead++;
  const text = read(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  text.split('\n').forEach((l, i) => {
    const code = l.replace(STRING, '""').replace(REGEX, '$1$2/r/').replace(/\/\/.*$/, '');
    if (NAMED.test(code)) return;
    for (const m of code.matchAll(/(?<![\w.$])-?\d+(\.\d+)?(?![\w.])/g)) if (!ALLOWED_NUMBERS.has(m[0])) findings.push(`${rel(f)}:${i + 1}: number ${m[0]}`);
  });
}

for (const a of APPS) {
  const S = join(ROOT, 'src', a);
  for (const f of walkAppCode(S, (n) => n.endsWith('.css'))) css(f);
  for (const f of walkAppCode(S, (n) => /\.m?js$/.test(n))) js(f);
}
if (!only) {
  for (const f of ['views', 'styles'].flatMap(role => walk(join(ROOT, 'src/shared', role), n => n.endsWith('.css')))) css(f);
  for (const f of ['src/shared', 'src/family/features'].flatMap(folder => walk(join(ROOT, folder), n => n.endsWith('.js')))) js(f);
  // The test asserts dimensions and limits with the expected values written in the assertion.
  const suites = ['unit/', 'table/'];
  for (const dir of ['tests', 'scripts']) for (const f of walk(join(ROOT, dir), (n, p) =>
    /\.m?js$/.test(n) && !suites.some(suite => p.startsWith(join(ROOT, 'tests', suite))))) js(f);
}
report('magic', findings, [[filesRead, 'stylesheets and scripts', 'no stylesheet and no script in scope']]);
