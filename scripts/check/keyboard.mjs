// Check the keyboard maps, reserved family keys, handler ownership and bundle order.
// The focus ring listens only to identify keyboard input. The dispatcher owns actions.
//   node scripts/check/keyboard.mjs [<site>] [--root=<folder>]
import { join, posix } from 'node:path';
import { parse } from 'acorn';
import { pathExists, ROOT, APPS, read, report } from './lib.mjs';
import { browserScriptSourcePaths } from '../build/browser-bundle.mjs';

const MANAGER = 'src/shared/interaction/keyboard.mjs';
const CORE = {cloudballoon:'adapters/core.js', cloudforest:'board-page.js', cloudsoup:'reference-page.js', cloudsunset:'chronology/core.mjs'};
const LET_LISTEN = ['src/shared/interaction/focus-ring.mjs'];
const LISTENS = /addEventListener\(\s*['"](keydown|keyup|keypress)['"]|\.onkey(?:down|up|press)\s*=/g;
const SAYS = /\bonKey\(\s*['"]([A-Za-z]+)['"]/g;
const findings = [];
const SITE_MAP = 'src/shared/config/keyboard.json';
const family = pathExists(join(ROOT, SITE_MAP)) ? JSON.parse(read(join(ROOT, SITE_MAP))) : { keys: [] };
const reserved = new Map(family.keys.flatMap(({ keys, action }) => keys.map(key => [key, action])));
if (!reserved.size) findings.push(`${SITE_MAP}: no family keys`);
let mapsRead = 0;
let partsRead = 0;
const bare = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function countCalls(node, name) {
  if (!node || typeof node !== 'object') return 0;
  return Number(node.type === 'CallExpression' && node.callee.name === name) +
    Object.values(node).flatMap(value => Array.isArray(value) ? value : [value]).reduce((count, child) => count + countCalls(child, name), 0);
}

function guardReturns(node) {
  if (!node || typeof node !== "object" || /Function/.test(node.type ?? "")) return [];
  if (node.type === "ReturnStatement") return [node.argument?.value];
  return Object.values(node).flatMap(value => Array.isArray(value) ? value : [value]).flatMap(guardReturns);
}
function checkCoreBinding(entry, corePath) {
  const parseModule = path => parse(read(join(ROOT, path)), { ecmaVersion: 'latest', sourceType: 'module' });
  if (!pathExists(join(ROOT, corePath))) return 'no core module ' + corePath;
  const core = parseModule(corePath);
  const initializers = core.body.flatMap(node =>
    node.type === 'ExportNamedDeclaration' && node.declaration?.type === 'FunctionDeclaration' &&
      /^initialize[A-Z]/.test(node.declaration.id.name) ? [node.declaration] : []);
  if (initializers.length !== 1) return corePath + ' must export one initializer';
  const [declaration] = initializers;
  const initializer = declaration.id.name;
  const returns = guardReturns(declaration.body);
  const canGuard = returns.includes(true) && returns.includes(false);
  const module = parseModule(entry);
  const imported = module.body.filter(node => node.type === 'ImportDeclaration' &&
    posix.join(posix.dirname(entry), node.source.value) === corePath)
    .flatMap(node => node.specifiers.filter(specifier => specifier.imported?.name === initializer));
  const start = module.body.find(node => node.type === 'ExportNamedDeclaration' && node.declaration?.id?.name === 'startPage');
  const calls = start?.declaration?.body?.body?.map(node => {
    if (node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression') return node.expression.callee.name;
    if (canGuard && node.type === 'IfStatement' && node.test.type === 'UnaryExpression' && node.test.operator === '!' &&
        node.test.argument.type === 'CallExpression' && node.consequent.type === 'ReturnStatement' && !node.consequent.argument && !node.alternate) {
      return node.test.argument.callee.name;
    }
    return undefined;
  }) ?? [];
  const local = imported.length === 1 ? imported[0].local.name : '';
  const position = calls.indexOf(local);
  if (!local || position < 0 || calls[position + 1] !== 'bindKeyboard' ||
    countCalls(start?.declaration?.body, local) !== 1 || countCalls(start?.declaration?.body, 'bindKeyboard') !== 1) {
    return 'bindKeyboard must follow ' + initializer + ' exactly once';
  }
  return null;
}

for (const a of APPS) {
  const build = join(ROOT, 'src', a, 'build.json'), mapPath = join(ROOT, 'src', a, 'config', 'keyboard.json');
  const scripts = pathExists(build) && JSON.parse(read(build)).scripts;
  const map = pathExists(mapPath) ? JSON.parse(read(mapPath)) : null;
  if (!map) { findings.push(`src/${a}: no consts/keyboard.json (a site with no key of its own holds an empty map)`); continue; }
  mapsRead++;
  for (const { keys = [], action } of map.keys) {
    for (const key of keys) {
      if (reserved.has(key)) {
        findings.push(`FR.27 src/${a}: ${JSON.stringify(key)} belongs to the family action "${reserved.get(key)}", but the product maps it to "${action}"`);
      }
    }
  }
  if (!scripts) { findings.push(`src/${a}: the family keys need a script`); continue; }
  const parts = browserScriptSourcePaths(ROOT, scripts);
  partsRead += parts.length;
  const classicCorePath = `src/${a}/${CORE[a] ?? 'features/core.js'}`;
  const corePath = scripts.entry ? classicCorePath.replace(/\.js$/, '.mjs') : classicCorePath;
  const at = parts.indexOf(MANAGER), core = parts.indexOf(corePath);
  if (at < 0) findings.push(`src/${a}: build.json lists no ${MANAGER}`);
  const hasOwnKeys = map.keys.length > 0 || (map.browser ?? []).length > 0;
  if (core < 0 && (hasOwnKeys || scripts.entry)) findings.push(`src/${a}: build.json lists no ${corePath}`);
  else if (scripts.entry) {
    const finding = checkCoreBinding(scripts.entry, corePath);
    if (finding) findings.push(`${scripts.entry}: ${finding}`);
  }
  else if (!scripts.entry && at >= 0 && at !== core + 1) findings.push(`src/${a}: build.json lists ${MANAGER} where the core part is not just before it`);
  const said = new Map();
  for (const part of parts) {
    const text = bare(read(join(ROOT, part)));
    for (const [, type] of text.matchAll(LISTENS)) if (part !== MANAGER && !LET_LISTEN.includes(part)) findings.push(`${part}: listens to ${type} itself; a key goes through the site's map and ${MANAGER}`);
    for (const [, action] of text.matchAll(SAYS)) said.set(action, [...(said.get(action) || []), part]);
  }
  // a key stands on the page it names, which the site's registry describes, or, naming none, on every page
  const pagesPath = join(ROOT, 'src', a, 'pages.json');
  const pages = pathExists(pagesPath) ? JSON.parse(read(pagesPath)).pages : {};
  for (const k of [...map.keys, ...(map.browser || [])]) {
    if (k.page !== undefined && !Object.hasOwn(pages, k.page)) findings.push(`src/${a}: the key of "${k.action ?? k.keys.join(' ')}" names the page ${k.page}, which pages.json does not describe`);
  }
  const mapped = new Set(map.keys.map((k) => k.action));
  for (const k of map.keys) {
    const parts = said.get(k.action) || [];
    if (!parts.length) findings.push(`src/${a}: the map's action "${k.action}" is said by no part (onKey)`);
    if (parts.length > 1) findings.push(`src/${a}: the action "${k.action}" is said by ${parts.length} parts (${parts.join(', ')})`);
  }
  for (const [action, parts] of said) if (!mapped.has(action)) findings.push(`${parts[0]}: says the action "${action}", which src/${a}'s map does not hold`);
}
report('keyboard', findings, [[mapsRead, 'key maps', 'no site holds consts/keyboard.json'], [partsRead, 'script parts', 'no site lists a script part']]);
