// The family's sound scripts as the sheet of sounds loads them: the family's press (scripts/build/sound.mjs writes it,
// the family's sound with its press) and each product's own script as its build ships it
// (src/apps/<site>/dist/<site>/sound.js), each with the --snd-* lengths its product's bundled stylesheet gives it. The
// names content/sounds.json shows are checked against the names each script holds: the keys of its SOUNDS = { … }, or
// of the sounds of the SETTINGS its build set into it; a script played by a method of its own offers that method too.
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { FAMILY_SRC, PRESS_SCRIPT, builtOf, addressOf } from './paths.mjs';
import { productConfig } from './config.mjs';
import { SOUNDS } from './content.mjs';
import { warn } from './problems.mjs';
import { familyPress } from '../../../../scripts/build/sound.mjs';
import { ROOT } from '../../../../scripts/build/places.mjs';

const FAMILY = 'family';
const SOUND_FILE = join(FAMILY_SRC, 'features', 'sound.js');
const OWN_FILE = 'sound.js';
const TABLE = /SOUNDS = \{/;
const SETTINGS = /const SETTINGS = (\{.*\});/;
const LENGTH = /(--snd-[a-z0-9-]+)\s*:\s*([^;]+);/g;
const SWITCH = /const KEY = '([^']+)'/;

const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : (warn(`no ${relative(ROOT, f)}: build its product first`), ''));

// the top-level keys of an object literal that opens at `open` in src
function keysAt(src, open) {
  let depth = 0, end = open;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) { end = i; break; }
  }
  const body = src.slice(open + 1, end);
  const names = []; let d = 0, token = '', fresh = true, inLine = false, inBlock = false, quote = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i], two = body.slice(i, i + 2);
    if (inLine) { if (ch === '\n') inLine = false; continue; }
    if (inBlock) { if (two === '*/') { inBlock = false; i++; } continue; }
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (two === '//') { inLine = true; i++; continue; }
    if (two === '/*') { inBlock = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{' || ch === '(' || ch === '[') { d++; continue; }
    if (ch === '}' || ch === ')' || ch === ']') { d--; continue; }
    if (d > 0) continue;
    if (fresh) {
      if (/[A-Za-z0-9_$]/.test(ch)) { token += ch; continue; }
      if (token && (ch === ':' || ch === ',')) { names.push(token); token = ''; fresh = ch === ','; continue; }
      if (/\s/.test(ch)) continue;
      token = ''; fresh = false; continue;
    }
    if (ch === ',') fresh = true;
  }
  if (token) names.push(token);
  return names;
}
// the names of the sounds a script holds
function namesOf(src) {
  const t = src.search(TABLE);
  if (t >= 0) return keysAt(src, src.indexOf('{', t));
  const s = SETTINGS.exec(src);
  return s ? Object.keys(JSON.parse(s[1]).sounds || {}) : [];
}
// the --snd-* lengths of a product's bundled stylesheet, the last of each winning as in the cascade
function lengthsOf(site) {
  const out = {};
  for (const m of read(join(builtOf(site), `${site}.css`)).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(LENGTH)) out[m[1]] = m[2].trim();
  return out;
}

// each product's script: where this dist/ holds it, the address a sheet loads it by, the built file it is copied from
function scripts() {
  return SOUNDS.products.map((p) => (p.script === FAMILY
    ? { product: p, at: PRESS_SCRIPT.replace('../', ''), address: PRESS_SCRIPT, text: familyPress, built: null, tokens: {}, silent: [] }
    : { product: p, at: `${p.id}/${OWN_FILE}`, address: addressOf(p.id, OWN_FILE), text: () => read(join(builtOf(p.id), OWN_FILE)), built: join(builtOf(p.id), OWN_FILE), tokens: lengthsOf(p.id), silent: Object.entries(productConfig(p.id, 'sounds.json').sounds)
      .filter(([, notes]) => notes.length === 0).map(([id]) => id) }));
}

// every name shown is a sound of its script, every sound of a script is named once
function check() {
  for (const s of scripts()) {
    const src = s.text(), p = s.product;
    const named = p.sounds.map((x) => x.id);
    const held = namesOf(src);
    if (p.method && !new RegExp(`\\bsound\\.${p.method} = `).test(src)) warn(`${p.id}: its script does not offer ${p.api}.${p.method}()`);
    for (const id of held) if (!named.includes(id)) warn(`${p.id}: "${id}" is a sound of its script that content/sounds.json does not name`);
    for (const id of named) if (!held.includes(id)) warn(`${p.id}: content/sounds.json names "${id}", which its script does not hold`);
    for (const id of new Set(named)) if (named.filter((n) => n === id).length > 1) warn(`${p.id}: "${id}" is named twice`);
  }
}

// the key the family's sound keeps the bar's switch under
const switchKey = () => {
  const sources = openSourceFiles();
  if (!sources.exists(SOUND_FILE)) { warn(`no ${relative(ROOT, SOUND_FILE)}: build its product first`); return ''; }
  return (SWITCH.exec(sources.read(SOUND_FILE, 'utf8')) || [, ''])[1];
};

export { scripts, check, switchKey };
