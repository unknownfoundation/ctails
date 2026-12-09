// Script and template literals are checked for copies of content, locale and configuration strings.
// The leftovers check (docs/repository/conventions.md, Where things live): a value of an app's content, words or config that its
// code or templates write as a literal: a string of five characters or more, quoted in a script or a template (or
// standing as a text in an HTML partial), equal to a string held in its content/, locales/ or config/, or in the
// family's locales/ (which every app reads). It lists them; it does not judge
// whether two equal strings mean the same. Not counted: comments; a named constant's value (`const UPPER_SNAKE = …`,
// the place where an id of the data's contract is named once); a class attribute's value in markup; the names
// JavaScript's typeof gives. The script scan reads ordinary single-line literals and literals in template expressions.
// It does not assemble phrases from fragments or scan attributes inside script template text. The counted unit is a
// script or template in an app that holds data strings. If none are found, the check fails.
//
//   node scripts/check/leftovers.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { lexemes } from './interface-words/lexemes.mjs';
import { ROOT, APPS, rel, read, walk, report, walkAppCode } from './lib.mjs';

const MIN = 5;
const FAMILY_LOCALES = join(ROOT, 'src/shared', 'locales');
const TYPE_NAMES = new Set(['object', 'string', 'number', 'boolean', 'function', 'undefined', 'symbol', 'bigint']);
const DECLARATIONS = new Set(['const', 'let', 'var']);
const INITIALIZER_OFFSET = 3; // The declaration keyword, name and equals sign precede the value.
const CONSTANT_NAME = /^[A-Z][A-Z0-9_]*$/;
const INFIX = /^(?:[+*\/%<>=&|^?-]+|\.|\?\.|:|in|instanceof|of)$/;
const PREFIX = new Set(['!', '~', 'new', 'await', 'typeof', 'void', 'delete']);
const CLASS_ATTR = 'class=';

function initializerEnd(tokens, start) {
  // The lexer groups nested expressions. Stop at a declaration separator or where a line can end the initializer.
  for (let index = start; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.kind === 'code' && (token.value === ';' || token.value === ',')) return index;
    if (index === start || token.line === tokens[index - 1].line) continue;
    const previous = tokens[index - 1];
    const previousNeedsOperand = previous.kind === 'code' && (INFIX.test(previous.value) || PREFIX.has(previous.value));
    const continuesExpression = token.kind === 'group' && token.value !== '{' ||
      token.kind === 'code' && INFIX.test(token.value);
    if (!previousNeedsOperand && !continuesExpression) return index;
  }
  return tokens.length;
}

function scriptLiterals(tokens, ordinarySpellings) {
  const phrases = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.kind === 'code' && DECLARATIONS.has(token.value) &&
        tokens[index + 1]?.kind === 'code' && CONSTANT_NAME.test(tokens[index + 1].value) &&
        tokens[index + 2]?.value === '=') {
      index = initializerEnd(tokens, index + INITIALIZER_OFFSET) - 1;
    } else if (token.kind === 'group') {
      phrases.push(...scriptLiterals(token.children, ordinarySpellings));
    } else if (token.kind === 'text') {
      if (token.slots.length) {
        for (const slot of token.slots) phrases.push(...scriptLiterals(slot.tokens));
      } else if (!ordinarySpellings || ordinarySpellings[token.line - 1].has(token.value)) {
        phrases.push(token.value);
      }
    }
  }
  return phrases;
}

// Keep the established raw, single-line spelling match for ordinary script literals.
function ordinaryScriptSpellings(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ''))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  return text.split('\n').map(line =>
    new Set([...line.matchAll(/(['"`])((?:\\.|(?!\1).){5,})\1/g)].map(match => match[2])));
}

function markupLiterals(source) {
  const text = source.replace(/<!--[\s\S]*?-->/g, '');
  const quoted = [...text.matchAll(/(['"])((?:\\.|(?!\1).){5,})\1/g)]
    .filter(match => text.slice(match.index - CLASS_ATTR.length, match.index) !== CLASS_ATTR)
    .map(match => match[2])
    .filter(phrase => !TYPE_NAMES.has(phrase));
  const shown = [...text.matchAll(/>([^<>{}]{5,})</g)].map(match => match[1].trim());
  return [...quoted, ...shown];
}

const findings = [];

let appsRead = 0;
let filesRead = 0;

function strings(v, acc) {
  if (typeof v === 'string') { if (v.length >= MIN) acc.add(v); }
  else if (Array.isArray(v)) v.forEach((x) => strings(x, acc));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'note' && !k.startsWith('$')) strings(x, acc);
  return acc;
}

for (const a of APPS) {
  const A = join(ROOT, 'src', a);
  const held = new Set();
  const places = [join(ROOT, 'data', a, 'content'), join(A, 'locales'), join(A, 'config'), FAMILY_LOCALES];
  for (const d of places) for (const f of walk(d, (n) => n.endsWith('.json') && !n.endsWith('.schema.json') && n !== 'keyboard.json')) strings(JSON.parse(read(f)), held);
  if (!held.size) continue;
  appsRead++;
  for (const f of walkAppCode(A, (n) => /\.(m?js|html)$/.test(n))) {
    filesRead++;
    const source = read(f);
    const phrases = f.endsWith('.html') ? markupLiterals(source) :
      scriptLiterals(lexemes(source), ordinaryScriptSpellings(source)).filter(phrase => !TYPE_NAMES.has(phrase));
    const seen = new Set();
    for (const phrase of phrases) {
      if (!held.has(phrase) || seen.has(phrase)) continue;
      seen.add(phrase);
      findings.push(`${rel(f)}: "${phrase.slice(0, 60)}" is held in the app's data`);
    }
  }
}
report('leftovers', findings, [[filesRead, 'source files', 'no script or template under an app that holds data strings'], [appsRead, 'apps']]);
