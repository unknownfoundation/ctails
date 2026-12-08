// Page registries cover every declared parameter and give every page a state that says what it shows.
// A parameter appears in a state of its own page. Each literal page and query/fragment combination has one declaration.
// Script reads belong to the params check.
//
//   node scripts/check/pages.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT, APPS, rel, read, report } from './lib.mjs';

const findings = [];
let statesRead = 0;
let pagesRead = 0;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function readRegistry(file) {
  const where = rel(file);
  let listing;
  try {
    listing = JSON.parse(read(file));
  } catch (error) {
    const problem = error instanceof SyntaxError ? `invalid JSON (${error.message})` : `cannot read registry (${error.code ?? error.message})`;
    findings.push(`${where}: ${problem}`);
    return;
  }
  if (!isRecord(listing)) findings.push(`${where}: must be an object`);
  else if (!isRecord(listing.pages)) findings.push(`${where}: pages must be an object`);
  else if (!Array.isArray(listing.states)) findings.push(`${where}: states must be an array`);
  else return listing;
}

for (const product of APPS) {
  const file = join(ROOT, 'src/apps', product, 'pages.json');
  if (!existsSync(file)) {
    findings.push(`src/apps/${product}: no registry of pages (pages.json)`);
    continue;
  }
  const listing = readRegistry(file);
  if (!listing) continue;
  const { pages, states } = listing;
  const where = rel(file);
  const registeredPages = Object.entries(pages);
  if (!registeredPages.length) findings.push(`${where}: registry has no pages`);
  if (!states.length) findings.push(`${where}: registry has no states`);
  statesRead += states.length;
  pagesRead += registeredPages.length;
  const coverage = new Map(registeredPages.map(([path]) => [path, {
    declarations: new Map(), usedParameters: new Set(),
  }]));
  for (const [path, page] of registeredPages) {
    const at = `${where}: pages[${JSON.stringify(path)}]`;
    if (!isRecord(page)) findings.push(`${at} must be an object`);
    else if (page.params !== undefined && !isRecord(page.params)) findings.push(`${at}.params must be an object`);
    else coverage.get(path).params = page.params ?? {};
  }
  for (const [index, row] of states.entries()) {
    const at = `${where}: states[${index}]`;
    if (!isRecord(row)) { findings.push(`${at} must be an object`); continue; }
    const { page, state, shows } = row;
    if (typeof page !== 'string' || !page.trim()) { findings.push(`${at} page must be a nonempty string`); continue; }
    if (typeof state !== 'string') { findings.push(`${at} state must be a string`); continue; }
    const observed = coverage.get(page);
    if (!observed) {
      findings.push(`${where}: a state on a page the registry does not describe: ${page}`);
      continue;
    }
    const first = observed.declarations.get(state);
    if (first === undefined) observed.declarations.set(state, index);
    else findings.push(`${where}: ${page}${state} declared in states[${first}] and states[${index}]`);
    for (const parameter of new URLSearchParams(state.split('#')[0]).keys()) {
      observed.usedParameters.add(parameter);
      if (observed.params && !Object.hasOwn(observed.params, parameter)) {
        findings.push(`${where}: the state "${state}" uses "${parameter}", which the page does not describe`);
      }
    }
    if (typeof shows !== 'string' || !shows.trim()) findings.push(`${where}: the state "${state}" does not say what it shows`);
  }
  for (const [path, { declarations, usedParameters, params }] of coverage) {
    if (!declarations.size) findings.push(`${where}: the page ${path} has no state`);
    for (const parameter of Object.keys(params ?? {})) {
      if (!usedParameters.has(parameter)) {
        findings.push(`${where}: the page ${path} describes "${parameter}", and none of its states uses it`);
      }
    }
  }
}
report('pages', findings, [[statesRead, 'states', 'no pages.json holds a state'], [pagesRead, 'pages', 'no pages.json describes a page']]);
