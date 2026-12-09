// Bundles a site's script from its parts: one file a feature (the side column's drawer, search, the dialog…), all run
// in one function in the list's order, so they share the core's names (`d`, `$`, `view()`…). A page opened from disk loads no ES module (Chrome refuses a module from file://), so the parts are joined by
// the build, not imported by the page. The list is the `scripts` part of the site's src/<site>/build.json:
// { "out": "<path in dist>", "head": [the comment's lines over the bundle], "parts": [file, …] }, each file given from
// the repository's root. It fails on a missing or repeated part. The family listener reads the family and product
// bindings supplied before the parts. Each part reads address parameters by name from PARAM, built from pages.json.
//
// A part may also be a module that a test imports (the dual-use form of docs/repository/conventions.md): a plain .mjs
// file whose top-level declarations carry `export` and which imports named declarations from earlier manifest parts.
// A relative import may reach a sibling, an app's library from its features or components, or another of the app's
// components from a component. The build drops each `export ` keyword before a top-level declaration and each import
// line it accepts, and fails on any other line that holds an `import` or an `export`
// at the start of a line or after an indent (an import with a comment or an attribute, an indented export), on a name the
// dependency does not export, and on a top-level name two parts declare, since the parts share one function's scope. A
// part's top level is read at the indent of its first line of code; what a declaration list, a destructuring and a text
// hold is read by brackets and quotes, so a regular expression holding a quote or a bracket can mislead it. The joined
// script is then compiled once, and a part that still does not parse (an `import` after another statement on its line)
// fails the build, named by the line it sits on. A line of a block comment or a text that opens with the word `import`
// or `export` is read as code.
//
//   node scripts/build/js.mjs <site>
import { openSourceFiles } from '../repository/source-files.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { walkCode, withoutLineComments } from './code-walk.mjs';
import { readRegisteredQueries } from './registered-queries.mjs';
import { reviewQuerySource } from './review-addresses.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
// a line that imports: its clause (`{ a, b }`, a default, a namespace; none for an import of effect alone) and its source
const IMPORT_LINE = /^import\b\s*(?:([^'";]*?)\s*from\s*)?(['"])([^'"\n]+)\2[ \t]*;?[ \t]*(?:\n|$)/gm;
const NAMED_CLAUSE = /^\{([^}]*)\}$/;
const NAME = /^[\w$]+$/;
const SIBLING = /^\.\/[^/]+\.mjs$/;
const RELATIVE_MODULE = /^(?:\.\/|(?:\.\.\/)+)(?:[\w-]+\/)*[\w-]+\.mjs$/;
const EXPORT_OF_DECLARATION = /^export\s+(?=(?:async\s+)?(?:function\b|class\b|const\b|let\b|var\b))/gm;
// a line that still imports or exports once the form's own lines are joined (a dynamic `import(` is an expression)
const OTHER_STATEMENT = /^[ \t]*(?:import\b(?!\s*\()|export\b).*$/gm;
const IMPORT_FORM = "a part imports named declarations from an earlier .mjs part in its folder or across its app's browser code folders (feature to lib, component to lib or component), and exports only top-level declarations (export function, class, const, let, var)";
const FIRST_WORD = /^[\w$]+/;
const CONTINUES_STATEMENT = /^$|[,=+\-*/%&|^?:<>!~]$/;
const BUILD_OWNER = 'the build';
const BUNDLE_FILE = 'bundle.js';
const SYNTAX_ERROR_LINE = /^[^\n]*?:(\d+)\n/;

const site = process.argv[2];
const buildPath = site && join(ROOT, 'src', site, 'build.json');
const list = buildPath && openSourceFiles().exists(buildPath) && JSON.parse(openSourceFiles().read(buildPath, 'utf8')).scripts;
if (!list) { console.error('usage: node scripts/build/js.mjs <site> (src/<site>/build.json, its "scripts")'); process.exit(2); }
let faults = 0;

function fault(message) {
  faults++;
  console.error(`js: ${message}`);
}

function splitAtTop(text, separator) {
  const pieces = [];
  let start = 0;
  walkCode(text, 0, (character, index, depth) => {
    if (character === separator && depth === 0) { pieces.push(text.slice(start, index)); start = index + 1; }
    return false;
  });
  pieces.push(text.slice(start));
  return pieces;
}

function indexAtTop(text, separator) {
  const index = walkCode(text, 0, (character, at, depth) => character === separator && depth === 0);
  return index < text.length ? index : -1;
}

// the names one binding of a declaration brings: an identifier, or the names of a destructuring pattern
function bindingNames(binding) {
  const text = binding.trim();
  if (!/^[{[]/.test(text)) return FIRST_WORD.test(text) ? [FIRST_WORD.exec(text)[0]] : [];
  const close = walkCode(text, 0, (character, index, depth) => depth === 0 && (character === '}' || character === ']'));
  const isObject = text[0] === '{';
  return splitAtTop(text.slice(1, close), ',').flatMap((element) => {
    let target = element.trim().replace(/^\.\.\./, '');
    const colon = isObject ? indexAtTop(target, ':') : -1;
    if (colon !== -1) target = target.slice(colon + 1);
    const equals = indexAtTop(target, '=');
    if (equals !== -1) target = target.slice(0, equals);
    return target.trim() ? bindingNames(target) : [];
  });
}

// the declarators of a `const`, `let` or `var` whose keyword ends at `from`: up to the `;`, or the line's end where
// the line does not go on
function declaratorsAfter(text, from) {
  const pieces = [];
  let start = from;
  const stop = walkCode(text, from, (character, index, depth) => {
    if (depth < 0 || (depth === 0 && character === ';')) return true;
    if (depth > 0) return false;
    if (character === ',') { pieces.push(text.slice(start, index)); start = index + 1; }
    return character === '\n' && !CONTINUES_STATEMENT.test(text.slice(start, index).trim());
  });
  pieces.push(text.slice(start, stop));
  return pieces;
}

// the whitespace that opens a part's first line of code: a feature part is written inside the bundle's function, so
// its top level is not at the first column
function topLevelIndent(text) {
  const first = text.split('\n').find((line) => line.trim() && !/^\s*(\/\/|\/\*|\*)/.test(line));
  return first ? /^[ \t]*/.exec(first)[0] : '';
}

// each name a part declares at its top level, and whether it exports it
function topLevelDeclarations(text) {
  const head = new RegExp(`^${topLevelIndent(text)}(?![ \\t])(export\\s+)?(?:(?:async\\s+)?function\\b\\s*\\*?\\s*([\\w$]+)|class\\s+([\\w$]+)|(const|let|var)\\s+)`, 'gm');
  const found = [];
  for (const match of text.matchAll(head)) {
    const [, exportKeyword, functionName, className] = match;
    const exported = Boolean(exportKeyword);
    const name = functionName ?? className;
    if (name) found.push({ name, exported });
    else for (const declarator of declaratorsAfter(text, match.index + match[0].length)) for (const bound of bindingNames(declarator)) found.push({ name: bound, exported });
  }
  return found;
}

// the names a dependency exports, or null where the file is not there (the list's own check names it)
function exportedNames(file) {
  const path = join(ROOT, file);
  if (!openSourceFiles().exists(path)) return null;
  return new Set(topLevelDeclarations(openSourceFiles().read(path, 'utf8')).filter((declaration) => declaration.exported).map((declaration) => declaration.name));
}

function isPartDependency(file, specifier, dependency) {
  if (SIBLING.test(specifier)) return true;
  if (!RELATIVE_MODULE.test(specifier)) return false;
  const app = `src/${site}/`;
  const isPure = path => ['lib/', 'engine/', 'reference/', 'chronology/'].some(folder => path.startsWith(app + folder));
  const fromFeature = ['features/', 'managers/', 'adapters/'].some(folder => file.startsWith(app + folder));
  const fromComponent = ['components/', 'views/'].some(folder => file.startsWith(app + folder));
  const progressRecord = 'src/shared/adapters/stored-progress-record.mjs';
  const progressReader = 'src/shared/adapters/stored-progress.mjs';
  return isPure(file) && (isPure(dependency) || dependency === app + 'adapters/table-snapshot.mjs') ||
    fromFeature && (dependency === progressReader || dependency === progressRecord) ||
    file === progressReader && dependency === progressRecord ||
    file === 'src/shared/views/sources/source-links.mjs' &&
      ['src/shared/lib/source-addresses.mjs', 'src/shared/lib/source-policy.mjs'].includes(dependency) ||
    (fromFeature || fromComponent) && ['lib/', 'engine/', 'reference/', 'chronology/', 'adapters/', 'managers/', 'views/'].some(folder => dependency.startsWith(app + folder)) ||
    fromComponent && (['components/', 'views/'].some(folder => dependency.startsWith(app + folder)) ||
      dependency === 'src/shared/views/sources/web-search-link.mjs');
}

// what one import line of a part comes to: nothing, when it is the form's own; a fault, otherwise
function checkImport(file, position, clause, specifier) {
  if (!SIBLING.test(specifier) && !RELATIVE_MODULE.test(specifier)) return fault(`${file}: imports "${specifier}"; ${IMPORT_FORM}`);
  const dependency = openSourceFiles().resolveImportPath(file, specifier);
  if (dependency === null) return fault(`${file}: imports ${specifier}, which has no physical source`);
  const relativeDependency = posix.relative(posix.dirname(file), dependency);
  const unchanged = openSourceFiles().locate(file) === join(ROOT, file) && dependency === posix.join(posix.dirname(file), specifier);
  const logicalSpecifier = unchanged ? specifier :
    relativeDependency.startsWith('../') ? relativeDependency : './' + relativeDependency;
  if (!isPartDependency(file, logicalSpecifier, dependency)) return fault(`${file}: imports "${specifier}"; ${IMPORT_FORM}`);
  const named = NAMED_CLAUSE.exec(clause ?? '');
  const names = named ? named[1].split(',').map((name) => name.trim()).filter(Boolean) : [];
  if (!named || !names.length || !names.every((name) => NAME.test(name))) {
    return fault(`${file}: imports "${specifier}" as "${(clause ?? 'for its effect alone').replace(/\s+/g, ' ')}"; ${IMPORT_FORM}`);
  }
  const dependencyPosition = list.parts.indexOf(dependency);
  if (dependencyPosition === -1) return fault(`${file}: imports ${specifier}, which the list does not name`);
  if (dependencyPosition === position) return fault(`${file}: imports ${specifier}, which is the importing part itself`);
  if (dependencyPosition > position) return fault(`${file}: imports ${specifier}, which the list names after it`);
  const exported = exportedNames(dependency);
  for (const name of names) if (exported && !exported.has(name)) fault(`${file}: imports "${name}", which ${specifier} does not export`);
}

// a part's text as the page's one function holds it: the form's own imports and `export ` keywords dropped
function joinedText(file, position, text) {
  const joined = text
    .replace(IMPORT_LINE, (line, clause, quote, specifier) => { checkImport(file, position, clause, specifier); return ''; })
    .replace(EXPORT_OF_DECLARATION, '');
  for (const other of joined.matchAll(OTHER_STATEMENT)) fault(`${file}: "${other[0].trim()}"; ${IMPORT_FORM}`);
  return joined;
}

// where a name is first declared, by the owner that declares it; a second owner of one name is a fault
function checkDeclarations(file, text, owners) {
  for (const { name } of topLevelDeclarations(text)) {
    const first = owners.get(name);
    if (first === undefined) owners.set(name, file);
    else if (first !== file) fault(`${file}: declares "${name}", which ${first} declares too; parts share one function's scope`);
  }
}

// the joined script compiled once: what the form's checks did not see still fails the build, named by the part its line is in
function checkParses(text, sections) {
  try {
    new Script(text, { filename: BUNDLE_FILE });
  } catch (error) {
    const line = Number(SYNTAX_ERROR_LINE.exec(error.stack ?? '')?.[1]);
    const section = sections.find((candidate) => line >= candidate.firstLine && line <= candidate.lastLine);
    fault(`${section?.owner ?? BUNDLE_FILE}: ${error.message}; the joined script does not parse`);
  }
}

const body = [];
const owners = new Map();
const partPaths = new Set();
const keyboardPart = 'src/shared/interaction/keyboard.js';
if (list.parts.includes(keyboardPart)) {
  for (const [name, file] of [
    ['FAMILY_KEYBOARD', 'src/shared/config/keyboard.json'],
    ['KEYBOARD', join('src', site, 'config', 'keyboard.json')],
  ]) {
    const { keys } = JSON.parse(openSourceFiles().read(join(ROOT, file), 'utf8'));
    const bindings = keys.map(({ keys, action }) => ({ keys, action }));
    body.push({ owner: BUILD_OWNER, text: `  var ${name} = ${JSON.stringify(bindings)};` });
    owners.set(name, BUILD_OWNER);
  }
}
const pagesPath = join(ROOT, 'src', site, 'pages.json');
const params = openSourceFiles().exists(pagesPath) ? [...readRegisteredQueries(pagesPath, openSourceFiles().read).pageParams].sort() : [];
if (params.length) {
  body.push({ owner: BUILD_OWNER, text: `  var REVIEW_QUERY = ${reviewQuerySource(process.env)};` });
  owners.set('REVIEW_QUERY', BUILD_OWNER);
}
if (params.length) { body.push({ owner: BUILD_OWNER, text: `  var PARAM = ${JSON.stringify(Object.fromEntries(params.map((p) => [p, p])))};` }); owners.set('PARAM', BUILD_OWNER); }
list.parts.forEach((file, position) => {
  const src = join(ROOT, file);
  if (partPaths.has(src)) { fault(`${file}: repeated script part`); return; }
  partPaths.add(src);
  if (!openSourceFiles().exists(src)) { fault(`no file ${file}`); return; }
  const source = openSourceFiles().read(src, 'utf8');
  checkDeclarations(file, source, owners);
  const text = joinedText(file, position, source);
  const shipped = list.stripLineComments ? withoutLineComments(text) : text;
  body.push({ owner: file, text: shipped.replace(/\n$/, '') });   // a part's own blank last line stays: it parts it from the next
});
const head = list.head.map((l) => `// ${l}`.trimEnd()).join('\n');
const opening = `${head}\n// Built script; not edited by hand.\n(${list.async ? 'async ' : ''}function () {\n  'use strict';\n`;
const text = `${opening}${body.map((section) => section.text).join('\n')}\n})();\n`;
if (!faults) {
  let nextLine = opening.split('\n').length;
  const sections = body.map((section) => {
    const firstLine = nextLine;
    nextLine += section.text.split('\n').length;
    return { owner: section.owner, firstLine, lastLine: nextLine - 1 };
  });
  checkParses(text, sections);
}
const out = join(ROOT, 'src/apps', site, 'dist', list.out);
if (!faults) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, text); }
console.log(`js ${site}: ${list.parts.length} parts → dist/${list.out}, ${faults} faults`);
process.exit(faults ? 1 : 0);
