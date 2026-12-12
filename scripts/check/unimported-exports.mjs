// A named export must have an importing module or a reader in a joined browser script.
// Namespace imports and dynamic imports whose namespace escapes count as readers of the namespace.
//   node scripts/check/unimported-exports.mjs [<site>] [--root=<folder>]
import { realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathExists, ALL_APPS, ROOT, only, read, rel, report, walk } from './lib.mjs';
import { isAuthoredSource, openSourceFiles } from '../repository/source-files.mjs';
import { decodedLiteral, lexemes } from './interface-words/lexemes.mjs';

const NAME = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;
const SCRIPT = /\.(?:m?js)$/;
const REEXPORT_SOURCE_OFFSET = 3;
const NAMESPACE_REEXPORT_SOURCE_OFFSET = 5;
const DECLARATIONS = new Set(['const', 'let', 'var', 'function', 'class']);

// Nonliteral loaders have explicit entry contracts rather than a named import in source.
const EXCEPTIONS = new Map([
  ['src/shared/features/loader.mjs#registerPartsLoader', 'parts loader builder imports this standalone browser entry'],
  ['src/shared/sound/sound-preference.mjs#startSound', 'sound builder imports this entry with the product settings and API name'],
  ['src/shared/press-sound.mjs#bindPress', 'sound builder imports the family press entry after sound startup'],
  ['scripts/generate/docs.mjs#repositoryDocs', 'docs check loads the generator by its fixture root'],
  ['scripts/test/mutate.mjs#default', 'Node loads the custom test reporter by command-line address'],
  // the repository's integration (src/integration_v2), outside the site, loads these by the module's path
  ['src/cloudsoup/reference/record-kinds.mjs#LEVELS_OPEN', 'integration v2 reads the open levels of the export'],
  ['src/cloudsoup/reference/record-kinds.mjs#SECTION_USE', 'integration v2 places a service use in its section'],
  ['src/cloudsoup/reference/record-kinds.mjs#SECTION_ELSE', 'integration v2 places an alternative in its section'],
  ['src/cloudsunset/build/config.mjs#ENTRY_ICONS', 'integration v2 checks every entry icon'],
  ['src/cloudsunset/build/config.mjs#RENAME_ANCHORS', 'integration v2 checks every rename anchor'],
]);

function literal(token) {
  return token?.kind === 'text' && !token.slots.length ? decodedLiteral(token.value) : null;
}

function entries(group) {
  const result = [];
  let start = 0;
  const children = group.children;
  for (let index = 0; index <= children.length; index++) {
    if (index !== children.length && children[index].value !== ',') continue;
    const [first, separator, alias] = children.slice(start, index);
    if (first) result.push([literal(first) ?? first.value, separator?.value === 'as' ? alias.value : first.value]);
    start = index + 1;
  }
  return result;
}

function commaGroups(tokens) {
  const groups = [];
  let start = 0;
  for (let index = 0; index <= tokens.length; index++) {
    if (index !== tokens.length && tokens[index].value !== ',') continue;
    groups.push(tokens.slice(start, index));
    start = index + 1;
  }
  return groups;
}

function bindingNames(token) {
  if (token?.kind === 'code' && NAME.test(token.value)) return [token.value];
  if (!token?.children || !['{', '['].includes(token.value)) return [];
  return commaGroups(token.children).flatMap(group => {
    const [first, separator, alias] = group;
    if (first?.value === '.') return bindingNames(group.find(part => NAME.test(part.value)));
    return bindingNames(token.value === '{' && separator?.value === ':' ? alias : first);
  });
}

function* nested(tokens) {
  yield tokens;
  for (const token of tokens) {
    if (token.children) yield* nested(token.children);
    for (const slot of token.slots ?? []) yield* nested(slot.tokens);
  }
}

function graph(modules) {
  const readers = new Map();
  const exports = new Map();
  function register(file, target, names) {
    if (!target?.startsWith('.')) return;
    const path = openSourceFiles(ROOT).resolveImportPath(file, target);
    const dependency = aliases.get(path) ?? path;
    if (dependency === file || !modules.has(dependency)) return;
    if (!readers.has(dependency)) readers.set(dependency, new Set());
    for (const name of names) readers.get(dependency).add(name);
  }
  for (const [file, tokens] of modules) {
    const declared = new Map();
    exports.set(file, declared);
    for (const [index, token] of tokens.entries()) {
      if (token.kind !== 'code' || !['import', 'export'].includes(token.value)) continue;
      const next = tokens[index + 1];
      if (next?.value === '(' || next?.value === '.') continue;
      if (token.value === 'export') {
        if (next?.value === '{') {
          const names = entries(next);
          for (const [, name] of names) declared.set(name, token.line);
          if (tokens[index + 2]?.value === 'from') register(file, literal(tokens[index + REEXPORT_SOURCE_OFFSET]), names.map(([name]) => name));
        } else if (next?.value === '*') {
          const alias = tokens[index + 2]?.value === 'as';
          if (alias) declared.set(tokens[index + REEXPORT_SOURCE_OFFSET].value, token.line);
          register(file, literal(tokens[index + (alias ? NAMESPACE_REEXPORT_SOURCE_OFFSET : REEXPORT_SOURCE_OFFSET)]), ['*']);
        } else if (next?.value === 'default') declared.set('default', token.line);
        else {
          const declaration = next?.value === 'async' ? index + 2 : index + 1;
          if (DECLARATIONS.has(tokens[declaration]?.value)) {
            const name = tokens[declaration + 1]?.value === '*' ? tokens[declaration + 2] : tokens[declaration + 1];
            for (const binding of bindingNames(name)) declared.set(binding, token.line);
            if (['const', 'let', 'var'].includes(tokens[declaration].value)) {
              for (let at = declaration + 2; at < tokens.length; at++) {
                const part = tokens[at];
                if (part.value === ';' || ['import', 'export'].includes(part.value)) break;
                if (part.value === ',') for (const binding of bindingNames(tokens[at + 1])) declared.set(binding, part.line);
              }
            }
          }
        }
        continue;
      }
      if (literal(next) !== null) continue;
      const names = [];
      for (let at = index + 1; at < tokens.length; at++) {
        const part = tokens[at];
        if (part.value === ';' || part.kind === 'text') break;
        if (part.value === 'from') { register(file, literal(tokens[at + 1]), names); break; }
        if (part.value === '{') names.push(...entries(part).map(([name]) => name));
        else if (part.value === '*') names.push('*');
        else if (at === index + 1 && NAME.test(part.value)) names.push('default');
      }
    }
    for (const sequence of nested(tokens)) for (const [index, token] of sequence.entries()) {
      if (token.kind !== 'code' || token.value !== 'import' || sequence[index + 1]?.value !== '(') continue;
      if (['.', '?.'].includes(sequence[index - 1]?.value)) continue;
      const target = literal(sequence[index + 1].children[0]);
      const equals = index - (sequence[index - 1]?.value === 'await' ? 2 : 1);
      const binding = sequence[equals - 1];
      const previous = sequence[equals]?.value;
      const following = sequence[index + 2]?.value;
      if ((!previous || previous === ';') && (!following || following === ';')) continue;
      const destructured = previous === '=' && binding?.value === '{';
      const hasRest = destructured && binding.children.some(part => part.value === '.');
      const names = destructured && !hasRest ? entries(binding).map(([name]) => name) : ['*'];
      register(file, target, names);
    }
  }
  return { readers, exports };
}

function joinedReaders(modules, exported, readers, findings) {
  let bundles = 0;
  for (const app of ALL_APPS) {
    const manifest = join(ROOT, 'src', app, 'build.json');
    if (!pathExists(manifest)) continue;
    const scripts = JSON.parse(read(manifest)).scripts;
    if (scripts?.entry) {
      // Each generated entry imports only its named initializer; every other read is an actual import.
      for (const [entry, initializer] of [[scripts.entry,'startPage'], ...(scripts.deferred ? [[scripts.deferred.entry,'startBoardViews']] : [])]) {
        if (!modules.has(entry)) findings.push(manifest + ': missing browser entry ' + entry);
        else {
          if (!readers.has(entry)) readers.set(entry, new Set());
          readers.get(entry).add(initializer);
        }
      }
      continue;
    }
    const parts = scripts?.parts ?? [];
    if (!parts.length) continue;
    bundles++;
    for (const file of parts) if (!modules.has(file)) findings.push(manifest + ': missing joined part ' + file);
    const words = new Map(parts.map(file => [file, new Set([...nested(modules.get(file) ?? [])]
      .flatMap(tokens => tokens.filter(token => token.kind === 'code').map(token => token.value)))]));
    for (const file of parts) {
      for (const name of exported.get(file)?.keys() ?? []) {
        if (name !== 'default' && parts.some(other => other !== file && words.get(other).has(name))) {
          if (!readers.has(file)) readers.set(file, new Set());
          readers.get(file).add(name);
        }
      }
    }
  }
  return bundles;
}

const files = ['src', 'scripts', 'tests'].flatMap(folder => walk(join(ROOT, folder), name => SCRIPT.test(name)));
const sources = openSourceFiles(ROOT);
const aliases = new Map(files.map(file => {
  const physical = isAuthoredSource(rel(file)) ? sources.resolvePhysicalFile(file) : file;
  return [rel(file), sources.relativePath(relative(realpathSync(ROOT), realpathSync(physical)))];
}));
const modules = new Map([...new Set(aliases.values())].map(file => [file, lexemes(read(join(ROOT, file)))]));
const { readers, exports: exported } = graph(modules);
const findings = [];
const bundles = joinedReaders(modules, exported, readers, findings);
let bindings = 0;
for (const [file, names] of exported) {
  if (file.startsWith('tests/') || (only && file.startsWith('src/') && !file.startsWith('src/' + only + '/'))) continue;
  for (const [name, line] of names) {
    bindings++;
    const reads = readers.get(file);
    if (reads?.has(name) || reads?.has('*') || EXCEPTIONS.has(file + '#' + name)) continue;
    findings.push(file + ':' + line + ': ' + name + ' has no importer');
  }
}
report('unimported-exports', findings, [[modules.size, 'source files', 'no JavaScript source files'], [bindings, 'exports'], [bundles, 'joined bundles']]);
