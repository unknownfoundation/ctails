// What the checks share: the repository's root (or --root=<folder>, for a planted copy), the apps, walking a folder,
// a file's path from the root, and reporting a check's findings with what it read, its count line and its exit code.
import { lstatSync, readdirSync, realpathSync, statSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readApps, readSourcePopulation } from '../build/places.mjs';

const APP_CODE_FOLDERS = ['build', 'components', 'consts', 'features', 'lib'];

const SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__', '.cache', 'coverage']);
const GENERATED_OUTPUT = /^(?:(?:src\/apps\/[^/]+\/)?dist|reports|publish)$/;
let sourcePopulation;

const argRoot = process.argv.find((a) => a.startsWith('--root='));
export const ROOT = argRoot ? resolve(argRoot.slice(7)) : resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
export const rel = (p) => relative(ROOT, p).split(sep).join(posix.sep);
export const read = (p) => readFileSync(p, 'utf8');
export const ALL_APPS = readApps(ROOT, populationFor(join(ROOT, 'src/apps')));
export const APPS = ALL_APPS.filter((a) => !only || a === only);

export function localPath(path) {
  if (!existsSync(path)) return false;
  const target = relative(realpathSync(ROOT), realpathSync(path));
  return target !== '..' && !target.startsWith('..' + sep) && !isAbsolute(target);
}

function walkFiles(dir, pick, acc, population) {
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) return acc;
  const entries = readdirSync(dir, { withFileTypes: true });
  const order = new Map(entries.map(entry => [entry.name, entry]));
  for (const name of [...order.keys()].sort()) {
    const entry = order.get(name);
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!GENERATED_OUTPUT.test(rel(p)) && (population ? population.directories.has(rel(p)) : !SKIP_DIRS.has(entry.name))) {
        walkFiles(p, pick, acc, population);
      }
    } else if ((!population || population.files.has(rel(p))) &&
        (entry.isFile() || (entry.isSymbolicLink() && localPath(p) && statSync(p).isFile()))) {
      if (pick(entry.name, p)) acc.push(p);
    }
  }
  return acc;
}

function populationFor(dir) {
  const path = rel(dir);
  // A check can ask for a generated copy of the sources in the system's temp folder, not the repository's sources.
  const temporary = rel(resolve(tmpdir()));
  const generatedCopy = temporary && temporary !== '..' && !temporary.startsWith('../') &&
    (path === temporary || path.startsWith(temporary + '/'));
  const source = path !== '..' && !path.startsWith('../') && !isAbsolute(path) &&
    !generatedCopy && !path.split('/').some((_, index, parts) => GENERATED_OUTPUT.test(parts.slice(0, index + 1).join('/')));
  if (!source) return null;
  if (sourcePopulation === undefined) sourcePopulation = readSourcePopulation(ROOT);
  return sourcePopulation;
}

export function walk(dir, pick = () => true, acc = []) {
  const population = populationFor(dir);
  if (population && !population.directories.has(rel(dir) || '.')) return acc;
  return walkFiles(dir, pick, acc, population);
}

// An independent build copy has its own files, not the original repository's source population.
export function walkGenerated(dir, pick) {
  return walkFiles(dir, pick, [], null);
}

export function walkAppCode(app, pick) {
  if (!lstatSync(app, { throwIfNoEntry: false })?.isDirectory()) return [];
  const population = populationFor(app);
  const entryFiles = readdirSync(app, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name !== 'build.mjs')
    .map(entry => join(app, entry.name))
    .filter(path => (!population || population.files.has(rel(path))) && pick(basename(path), path));
  return [...entryFiles, ...APP_CODE_FOLDERS.flatMap(folder => walk(join(app, folder), pick))].sort();
}

// the string constants a source folder names once (`const UPPER_SNAKE = '…'`, `var UPPER_SNAKE = '…'`, exported or not),
// by name: where code passes a constant, a check reads the value it stands for
export function constants(sources) {
  const out = new Map();
  for (const f of sources) for (const [, k, , v] of read(f).matchAll(/(?:const|var|let)\s+([A-Z][A-Z0-9_]*)\s*=\s*(['"])([^'"\n]*)\2/g)) out.set(k, v);
  return out;
}

// What a check read, by its unit, and what it found. `reads` is a list of `[count, unit, reasonIfNone]`: a unit with a
// reason must be read at least once, and a count of 0 is a finding that names the unit and the reason, so a run over
// nothing never looks like a clean tree; a unit without one is told for the reader alone, and a fourth member says the
// verb where it is not "read" (`[2, 'sites', undefined, 'held']`). The findings come out in one
// sorted order, the count line last: `<check>: N <unit> read, N findings [in <scope>]`.
export function summarize(check, findings, reads, scope) {
  const all = [...findings, ...reads.filter(([count, , reason]) => count === 0 && reason).map(([, unit, reason]) => `read no ${unit}: ${reason}`)].sort();
  const readText = reads.map(([count, unit, , verb = 'read']) => `${count} ${unit} ${verb}`).join(', ');
  const count = `${check}: ${readText}, ${all.length} finding${all.length === 1 ? '' : 's'}${scope ? ` in ${scope}` : ''}`;
  return { lines: [...all.map((f) => `${check}: ${f}`), count], code: all.length ? 1 : 0 };
}

// prints the summary and exits with its code
export function report(check, findings, reads) {
  const { lines, code } = summarize(check, findings, reads, only);
  for (const line of lines) console.log(line);
  process.exit(code);
}

// A full check includes the published copies alongside the standalone builds.
export function findBuiltDocuments(findings) {
  const folders = APPS.map(site => join(ROOT, 'src/apps', site, 'dist'));
  const assembled = join(ROOT, 'dist');
  if (!only && existsSync(assembled)) folders.push(assembled);
  return folders.flatMap(folder => {
    const pages = walk(folder, name => name.endsWith('.html'));
    if (!pages.length) findings.push(`${rel(folder)}: no built page (build the site)`);
    return pages;
  });
}
