// Comparisons use an explicit reference. Its registry determines whether to open a state at its design address.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { builtFiles, openBuildReference, requireBuiltHtml } from './build-reference.mjs';
import { openSourceFiles } from '../../scripts/repository/source-files.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
// the exit of a run the browser or a root failed under (1 is a difference found, 2 a wrong call)
export const RUN_FAILED = 3;
// an address of the state's own page (a query or an anchor, or nothing), and where a page's path ends in an address
const OF_THE_PAGE = /^[?#]|^$/;
const PAGE_END = /[?#]/;

const sources = openSourceFiles(ROOT);
const normalizeSourceName = path => (path instanceof URL ? fileURLToPath(path) : path).replace(/\/$/, '');

export const resolveSourcePath = path => sources.resolvePhysicalFile(normalizeSourceName(path));
export const resolveSourceUrl = path => pathToFileURL(resolveSourcePath(path));
export const listSourceEntries = path => sources.entries(normalizeSourceName(path));
export const listSourceNames = path => listSourceEntries(path).map(entry => entry.name);
export function listSourceMembers(folder) {
  return listSourceEntries(folder).flatMap(entry => entry.isDirectory()
    ? [entry.name, ...listSourceMembers(join(normalizeSourceName(folder), entry.name)).map(name => join(entry.name, name))]
    : [entry.name]);
}
export function writeFixtureMap(root, moved = {}) {
  writeFileSync(join(root, 'scripts/repository/source-locations.json'), JSON.stringify({ schemaVersion: 1, moved }) + '\n');
}

export function copyFixtureFiles(root, paths) {
  const moved = {};
  for (const logical of paths.toSorted()) {
    const source = resolveSourcePath(logical);
    const physical = relative(ROOT, source);
    const destination = join(root, physical);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(source, destination);
    if (logical !== physical) moved[logical] = physical;
  }
  writeFixtureMap(root, moved);
}

export function copySourceFolder(folder, destination) {
  mkdirSync(destination, { recursive: true });
  for (const entry of listSourceEntries(folder)) {
    const path = join(normalizeSourceName(folder), entry.name);
    const target = join(destination, entry.name);
    if (entry.isDirectory()) copySourceFolder(path, target);
    else copyFileSync(resolveSourcePath(path), target);
  }
}

// An executable copy keeps original physical module neighbours and the matching location map.
export function copySourceTree(destination, folders, include = () => true) {
  function listFilesIn(folder) {
    return listSourceEntries(folder).flatMap(entry => {
      if (entry.name === 'dist') return [];
      const path = join(folder, entry.name);
      if (!include(path)) return [];
      return entry.isDirectory() ? listFilesIn(path) : [path];
    });
  }
  copyFixtureFiles(destination, folders.flatMap(listFilesIn));
}
// a flag's value, `--<name>=<value>`, or the default
export const flag = (args, name, d) => { const at = `--${name}=`, a = args.find((x) => x.startsWith(at)); return a ? a.slice(at.length) : d; };
// the sites a run names: one, or all that hold a registry of pages; held to an earlier copy, "all" keeps the sites that
// copy has built (a site newer than a tag is named and left out)
export function sitesOf(which, args = []) {
  if (!which) return [];
  const root = resolve(flag(args, 'root', ROOT));
  const sources = openSourceFiles(root);
  const sites = (which === 'all' ? sources.entries('src/apps').map(entry => entry.name) : [which]).filter(site =>
    /^[a-z][a-z0-9-]*$/.test(site) && sources.exists(join(root, 'src/apps', site, 'pages.json')));
  const against = flag(args, 'against', '');
  if (which !== 'all' || !against) return sites;
  const reference = openBuildReference(against, root);
  try {
    const selected = sites.filter(site => {
      const built = builtFiles(join(reference.root, 'src/apps', site, 'dist')).some(file => file.endsWith('.html'));
      if (!built) console.log(`== ${site}: not built in ${against}, left out`);
      return built;
    });
    if (!selected.length) throw new Error(`Reference ${against} has no comparable built HTML. Supply a prepared build folder.`);
    return selected;
  } finally { reference.close(); }
}
export const registry = (site, root = ROOT) => JSON.parse(openSourceFiles(root).read(join(root, 'src/apps', site, 'pages.json'), 'utf8'));
// the pages the press sweep visits: the sample a site names (`tests/presses/<site>.sweep.json`), in its order, or
// every page of its registry; a sample page the registry does not hold stops the run
export function sweepOf(reg, sample) {
  if (sample === null) return Object.keys(reg.pages);
  const stray = sample.filter((p) => !(p in reg.pages));
  if (stray.length) throw new Error(`the sweep names pages its registry does not hold: ${stray.join(', ')}`);
  return sample;
}
// the sample of a site's sweep, or null where it names none
export const sweepSample = (site) => {
  const f = join(ROOT, 'tests', 'presses', `${site}.sweep.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
};

// the page an address opens and its query and anchor: a query or an anchor alone (or nothing) is of `page`, the
// state's own; an address that opens with a path names its own page
export function pageAndRest(page, address) {
  if (OF_THE_PAGE.test(address)) return { page, rest: address };
  const at = address.search(PAGE_END);
  return at < 0 ? { page: address, rest: '' } : { page: address.slice(0, at), rest: address.slice(at) };
}

function addressesOf(root, site) {
  const path = join(root, 'src/apps', site, 'pages.json');
  return new Set(openSourceFiles(root).exists(path) ? registry(site, root).states.map(knownAs) : []);
}

// a state as a registry holds it: its page and its state, for a state of one page is no state of another
export const knownAs = (s) => `${s.page}${s.state || ''}`;

export function roots(site, args, { comparison = true } = {}) {
  const built = (root) => (page) => join(root, 'src/apps', site, 'dist', page);
  const rootB = resolve(flag(args, 'root', ROOT));
  const b = { name: rootB === ROOT ? 'the build' : rootB, path: built(rootB), address: state => state.state || '' };
  const url = (source, page, state = '') => {
    const at = pageAndRest(page, state);
    return pathToFileURL(source.path(at.page)).href + at.rest;
  };
  b.url = (page, state) => url(b, page, state);
  const against = flag(args, 'against', '');
  const design = flag(args, 'design', '');
  let reference;
  const done = () => reference?.close();
  if (!comparison) return { a: null, b, rootB, known: [], done };

  let a, known = new Set();
  if (!against) {
    if (!design) throw new Error('Supply a prepared build with --against or a design folder with --design');
    if (!existsSync(design)) throw new Error(`no design folder: ${design}`);
    a = { name: 'the design', path: (page) => join(resolve(design), page) };
  } else {
    reference = openBuildReference(against, rootB);
    a = { name: against, path: built(reference.root) };
    try {
      requireBuiltHtml(a.path(''));
      known = addressesOf(reference.root, site);
    } catch (error) {
      done();
      throw error;
    }
  }
  a.address = (state) => state.design && !known.has(knownAs(state)) ? state.design : state.state || '';
  a.url = (page, state) => url(a, page, state);
  return { a, b, rootB, known: [...known], done };
}
