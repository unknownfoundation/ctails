// Check the keyboard maps, reserved family keys, handler ownership and bundle order.
// The focus ring listens only to identify keyboard input. The dispatcher owns actions.
//   node scripts/check/keyboard.mjs [<site>] [--root=<folder>]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, APPS, read, report } from './lib.mjs';

const MANAGER = 'src/family/features/keyboard.js';
const CORE = 'features/core.js';
const LET_LISTEN = ['src/family/features/focus-ring.js'];
const LISTENS = /addEventListener\(\s*['"](keydown|keyup|keypress)['"]|\.onkey(?:down|up|press)\s*=/g;
const SAYS = /\bonKey\(\s*['"]([A-Za-z]+)['"]/g;
const findings = [];
const FAMILY_MAP = 'src/family/consts/keyboard.json';
const family = existsSync(join(ROOT, FAMILY_MAP)) ? JSON.parse(read(join(ROOT, FAMILY_MAP))) : { keys: [] };
const reserved = new Map(family.keys.flatMap(({ keys, action }) => keys.map(key => [key, action])));
if (!reserved.size) findings.push(`${FAMILY_MAP}: no family keys`);
let mapsRead = 0;
let partsRead = 0;
const bare = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

for (const a of APPS) {
  const build = join(ROOT, 'src/apps', a, 'build.json'), mapPath = join(ROOT, 'src/apps', a, 'consts', 'keyboard.json');
  const scripts = existsSync(build) && JSON.parse(read(build)).scripts;
  const map = existsSync(mapPath) ? JSON.parse(read(mapPath)) : null;
  if (!map) { findings.push(`src/apps/${a}: no consts/keyboard.json (a site with no key of its own holds an empty map)`); continue; }
  mapsRead++;
  for (const { keys = [], action } of map.keys) {
    for (const key of keys) {
      if (reserved.has(key)) {
        findings.push(`FR.27 src/apps/${a}: ${JSON.stringify(key)} belongs to the family action "${reserved.get(key)}", but the product maps it to "${action}"`);
      }
    }
  }
  if (!scripts) { findings.push(`src/apps/${a}: the family keys need a script`); continue; }
  partsRead += scripts.parts.length;
  const at = scripts.parts.indexOf(MANAGER), core = scripts.parts.indexOf(`src/apps/${a}/${CORE}`);
  if (at < 0) findings.push(`src/apps/${a}: build.json lists no ${MANAGER}`);
  const hasOwnKeys = map.keys.length > 0 || (map.browser ?? []).length > 0;
  if (core < 0 && hasOwnKeys) findings.push(`src/apps/${a}: build.json lists no src/apps/${a}/${CORE}`);
  else if (at >= 0 && at !== core + 1) findings.push(`src/apps/${a}: build.json lists ${MANAGER} where the core part is not just before it`);
  const said = new Map();
  for (const part of scripts.parts) {
    const text = bare(read(join(ROOT, part)));
    for (const [, type] of text.matchAll(LISTENS)) if (part !== MANAGER && !LET_LISTEN.includes(part)) findings.push(`${part}: listens to ${type} itself; a key goes through the site's map and ${MANAGER}`);
    for (const [, action] of text.matchAll(SAYS)) said.set(action, [...(said.get(action) || []), part]);
  }
  // a key stands on the page it names, which the site's registry describes, or, naming none, on every page
  const pagesPath = join(ROOT, 'src/apps', a, 'pages.json');
  const pages = existsSync(pagesPath) ? JSON.parse(read(pagesPath)).pages : {};
  for (const k of [...map.keys, ...(map.browser || [])]) {
    if (k.page !== undefined && !Object.hasOwn(pages, k.page)) findings.push(`src/apps/${a}: the key of "${k.action ?? k.keys.join(' ')}" names the page ${k.page}, which pages.json does not describe`);
  }
  const mapped = new Set(map.keys.map((k) => k.action));
  for (const k of map.keys) {
    const parts = said.get(k.action) || [];
    if (!parts.length) findings.push(`src/apps/${a}: the map's action "${k.action}" is said by no part (onKey)`);
    if (parts.length > 1) findings.push(`src/apps/${a}: the action "${k.action}" is said by ${parts.length} parts (${parts.join(', ')})`);
  }
  for (const [action, parts] of said) if (!mapped.has(action)) findings.push(`${parts[0]}: says the action "${action}", which src/apps/${a}'s map does not hold`);
}
report('keyboard', findings, [[mapsRead, 'key maps', 'no site holds consts/keyboard.json'], [partsRead, 'script parts', 'no site lists a script part']]);
