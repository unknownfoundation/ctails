// The audit of the four sites against the family's scale: every type size, space (padding, margin, gap), radius,
// duration and curve each site's bundled stylesheet uses (src/apps/<site>/dist/<site>/<site>.css, the family's shared parts
// and the site's own, as the site ships them), counted, each mapped to a step of the scale
// (src/family/tokens/scale.tokens.json) or given the step to take instead. Reads only; prints Markdown to the
// terminal, then one count line: each site's uses and how many of them are off the scale. Build the sites first.
//
//   node src/apps/system/tools/audit.mjs [--only=<site>] [--totals] [--colours]
//     --only     one site       --totals   the count line alone       --colours  each site's colours and colour tokens
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const SCALE_FILE = join(ROOT, 'src/family', 'tokens', 'scale.tokens.json');
const SITES = [['Cloud Soup', 'cloudsoup'], ['Cloud Balloon', 'cloudballoon'], ['Cloud Forest', 'cloudforest'], ['Cloud Sunset', 'cloudsunset']];
const scope = process.argv.find(arg => arg === '--only' || arg.startsWith('--only='));
const ONLY = scope === '--only' ? '' : scope?.slice('--only='.length);
if (scope && !SITES.some(([, site]) => site === ONLY)) {
  console.error(`audit: unsupported scope ${ONLY ?? ''}; supported products: ${SITES.map(([, site]) => site).join(', ')}`);
  process.exit(2);
}
const PX_PER_REM = 16;
const MS_PER_SECOND = 1000;
const NEAR = 0.5;                 // a length within half a pixel of a step is on it
const CURVE_NEAR = 0.005;         // a curve's numbers within this of a step's are on it
const HAIRLINE = 1;               // a space of a pixel or less is a nudge
const TYPE_FLOOR = 16;            // no type under the scale's first step
const WORLD_FLOOR = '--d-4';      // a world's motion is watched: never shorter than this step
const LOOP = 2000;                // a duration this long with no named role is a resting loop
const BIG_RADIUS = 100;           // a radius this large draws a disc
const ROUND_RADIUS = 400;
const AS_SHOWN = 4;               // how many spellings of a value a row shows
const DEPTH = 8;                  // how deep a var() is followed
// the scale's steps, by kind, read from the family's tokens: [name, px or ms]
const STEP = { type: /^--t-\d$/, space: /^--s-\d$/, radius: /^--r-\d$/, duration: /^--d-\d$/ };
const SCALE = { type: [], space: [], radius: [], duration: [] };
const CURVES = [];
for (const item of JSON.parse(readFileSync(SCALE_FILE, 'utf8')).items) for (const t of item.tokens || []) {
  if (!t.name) continue;
  for (const [kind, re] of Object.entries(STEP)) if (re.test(t.name)) SCALE[kind].push([t.name, kind === 'duration' ? parseFloat(t.$value) : parseFloat(t.$value) * (t.$value.endsWith('rem') ? PX_PER_REM : 1)]);
  const c = /^cubic-bezier\(([^)]*)\)$/.exec(t.$value);
  if (t.name.startsWith('--e-') && c) CURVES.push([t.name, c[1].split(',').map(Number)]);
}
const MS = Object.fromEntries(SCALE.duration);
// What each named motion of the sites is: [tempo, the step it takes, what it is, travel]. Tempo "ui" answers fast
// (--d-1 to --d-3); "world" is watched (--d-4 to --d-7). Travel: what the styles say of how far it goes.
const ROLE = {
  'var(--dur-press)': ['ui', '--d-1', 'a press'],
  'var(--dur-drawer)': ['ui', '--d-3', 'the drawer opening (phone)'],
  'var(--dur-register)': ['world', '--d-7', 'the entrance: the two plates come into register'],
  'var(--dur-name)': ['world', '--d-6', 'the entrance: the name grows out of its initials'],
  'var(--delay-name)': ['world', '--d-1', 'the initials stand together first (a delay)'],
  'var(--dur-say)': ['world', '--d-4', 'the feedback arriving under the card'],
  'var(--dur-drop)': ['world', '--d-5', 'a sack falls overboard'],
  'var(--dur-part)': ['world', '--d-6', 'the clouds part at the summit'],
  'var(--dur-climb)': ['world', '--d-5', 'the aerostat climbs a layer'],
  'var(--dur-fall)': ['world', '--d-5', 'a layer of cloud falls away'],
  'var(--dur-summit)': ['world', '--d-6', 'the summit: the sky opens, the aerostat grows'],
  'var(--stagger)': ['world', 'none', 'a stagger between clouds (a delay)'],
  'var(--dur-lift)': ['ui', '--d-2', 'a playable card lifts'],
  'var(--dur-veil)': ['ui', '--d-3', 'the board dims under the open question'],
  'var(--dur-fan)': ['ui', '--d-3', 'the hand fans'],
  'var(--dur-refuse)': ['ui', '--d-3', 'a card that may not be played refuses'],
  'var(--dur-deal)': ['world', '--d-6', 'the entrance of the board: the hand dealt card by card'],
  'var(--dur-lay)': ['world', '--d-4', 'a card lands on the pile'],
  'var(--dur-throw)': ['world', '--d-5', 'a card thrown from the hand to the pile'],
  'var(--dur-open)': ['ui', '--d-3', 'the question or an entry opens'],
  'var(--dur-turn)': ['world', '--d-4', 'a card turns'],
  'var(--dur-verdict)': ['world', '--d-4', 'the verdict and its stamp'],
  'var(--dur-pass)': ['world', '--d-5', 'the turn passes to the next seat'],
  'var(--dur-light)': ['world', '--d-6', 'the light moves to the next seat'],
  'var(--dur-signal)': ['ui', '--d-3', 'a signal of the timer'],
  'var(--dur-critter)': ['world', '--d-4', 'a creature of the corners acts'],
  'var(--dur-sink)': ['world', '--d-7', 'the entrance: the sun sinks to its place'],
  'var(--dur-fill)': ['world', '--d-6', 'the counts fill, one after another'],
  'var(--dur-follow)': ['ui', '--d-1', 'the sun follows the hand (a drag answers at once)'],
  'var(--dur-night)': ['world', '--d-6', 'night falls as the share left falls'],
};
const KEYWORD_CURVES = { ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1] };
const SYMMETRY = 0.12;            // a curve this near its mirror, starting flat, moves from place to place
const FLAT_START = 0.2;

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const row = (cells) => '| ' + cells.join(' | ') + ' |';
const words = (v) => topLevelSplit(v, ' ').filter(Boolean);
const nearest = (steps, v) => steps.reduce((best, s) => (Math.abs(s[1] - v) < Math.abs(best[1] - v) ? s : best), steps[0]);

// every "prop: value" inside a block, with the selector it belongs to (nested @media blocks flattened)
function declarations(css) {
  const out = [], stack = []; let buf = '';
  for (const ch of css) {
    if (ch === '{') { stack.push(buf.trim()); buf = ''; }
    else if (ch === '}') { if (buf.trim()) out.push(...split(buf, stack.at(-1))); buf = ''; stack.pop(); }
    else if (ch === ';') { out.push(...split(buf, stack.at(-1))); buf = ''; }
    else buf += ch;
  }
  return out;
}
function split(text, sel) {
  const i = text.indexOf(':'); if (i < 0) return [];
  const prop = text.slice(0, i).trim(), value = text.slice(i + 1).trim();
  if (!prop || /[{}]/.test(prop) || prop.includes(' ')) return [];
  return [{ prop, value, sel: sel || '' }];
}
function topLevelSplit(v, sep) {
  const parts = []; let depth = 0, cur = '';
  for (const ch of v) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === sep && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch; }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}
function follow(value, tokens, depth = 0) {
  if (depth > DEPTH) return value;
  return value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (m, name, fb) => {
    if (tokens.has(name)) return follow(tokens.get(name), tokens, depth + 1);
    return fb ? follow(fb.trim(), tokens, depth + 1) : m;
  });
}
function px(len) {
  const m = /^(-?[\d.]+)(px|rem|em)$/.exec(len.trim()); if (!m) return null;
  const n = parseFloat(m[1]); return { px: m[2] === 'px' ? n : n * PX_PER_REM, unit: m[2] };
}
function curveOf(text) {
  const m = /cubic-bezier\(([^)]*)\)/.exec(text); if (m) return m[1].split(',').map(Number);
  return KEYWORD_CURVES[text.trim()] || null;
}
function mapCurve(c, written) {
  if (written.trim() === 'linear') return ['no step', 'linear moves without ease: take `--e-out` (or `--e-in-out` for a move from place to place)'];
  for (const [n, s] of CURVES) if (s.every((x, i) => Math.abs(x - c[i]) < CURVE_NEAR)) return [n, 'on the scale'];
  const over = c[1] > 1 || c[3] > 1, sym = Math.abs(c[0] - (1 - c[2])) < SYMMETRY && c[1] < FLAT_START;
  return ['no step', `take \`${over ? '--e-settle' : sym ? '--e-in-out' : '--e-out'}\``];
}

// one row of a length's table: its value, how it is written, its uses, its step and what to do
function lengthRow(cat, value, e) {
  const as = [...e.as].slice(0, AS_SHOWN).map((x) => '`' + x + '`').join(', ');
  const v = px(value); let step, action, off = false;
  if (cat === 'radius' && (/^(999|9999)px$|^50%$|^62rem$|^100(0)?px$/.test(value) || (v && v.px >= ROUND_RADIUS))) { step = '`--r-round`'; action = 'on the scale'; }
  else if (cat === 'radius' && v && v.px >= BIG_RADIUS) { step = 'no step'; off = true; action = 'a disc drawn by a radius: take `--r-round`'; }
  else if (value === 'inherit') { step = 'inherits'; action = 'no value of its own'; }
  else if (!v) {
    const parts = [...value.matchAll(/(-?[\d.]+)(px|rem)\b/g)].map((m) => Math.abs(parseFloat(m[1]) * (m[2] === 'rem' ? PX_PER_REM : 1)));
    const steps = SCALE[cat] || [];
    const offParts = parts.filter((p) => !steps.some((s) => Math.abs(s[1] - p) < NEAR));
    if (/cq[wh]|vw|svh|%/.test(value) && !/^max\(/.test(value)) { step = 'no step'; off = true; action = 'relative to its box: keep only inside a drawing, else take a step'; }
    else if (/^max\(/.test(value)) { step = 'fluid'; action = 'a page edge: its floor is a step; keep'; }
    else if (/\/\s*-?2\s*\)/.test(value) || /\/\s*-?2\s*[+-]/.test(value)) { step = 'geometry'; action = 'centring by half a size: drawing geometry, keep'; }
    else if (!offParts.length) { step = 'built of steps'; action = 'on the scale'; }
    else { step = 'no step'; off = true; action = `off-scale part ${[...new Set(offParts)].map((p) => +p.toFixed(2) + ' px → `' + nearest(steps, p)[0] + '`').join(', ')}`; }
  } else {
    const nb = nearest(SCALE[cat], Math.abs(v.px));
    if (Math.abs(Math.abs(v.px) - nb[1]) < NEAR) { step = '`' + nb[0] + '`'; action = v.px < 0 ? 'on the scale (negative)' : 'on the scale'; }
    else if (cat === 'space' && Math.abs(v.px) <= HAIRLINE) { step = 'no step'; off = true; action = 'a hairline nudge: drop it'; }
    else { step = 'no step'; off = true; action = cat === 'type' && v.px < TYPE_FLOOR ? 'under the floor: take `--t-1`' : `take \`${nb[0]}\` (${nb[1]})`; }
  }
  const shown = v ? `${+v.px.toFixed(2)} px${v.unit === 'em' ? ' (em)' : ''}` : '`' + value + '`';
  return { line: row([shown, as, e.n, step, action]), off };
}

function audit(name, site) {
  const file = join(ROOT, 'src/apps', site, 'dist', site, `${site}.css`);
  if (!existsSync(file)) { console.error(`audit: no src/apps/${site}/dist/${site}/${site}.css: build the site first`); process.exit(2); }
  const decls = declarations(strip(readFileSync(file, 'utf8')));
  const tokens = new Map();
  for (const d of decls) if (d.prop.startsWith('--') && !tokens.has(d.prop)) tokens.set(d.prop, d.value);
  const tally = { type: new Map(), space: new Map(), radius: new Map(), duration: new Map(), curve: new Map() };
  const add = (cat, key, written) => { const t = tally[cat]; if (!t.has(key)) t.set(key, { n: 0, as: new Set() }); const e = t.get(key); e.n++; e.as.add(written); };
  for (const d of decls) {
    if (d.prop.startsWith('--')) continue;
    const p = d.prop, raw = d.value.replace(/!important/, '').trim();
    if (p === 'font-size' || p === 'font') {
      let w = raw;
      if (p === 'font') { const m = /(?:^|\s)((?:var\([^)]*\)|[\d.]+(?:px|rem|em)|clamp\([^)]*\)))(?:\/[^\s]+)?\s+["'\w]/.exec(raw); if (!m) continue; w = m[1]; }
      if (/^(inherit|1em|100%)$/.test(w.trim())) continue;
      add('type', follow(w, tokens), w);
    } else if (/^(padding|margin|gap|row-gap|column-gap)(-(block|inline|top|right|bottom|left)(-(start|end))?)?$/.test(p)) {
      for (const w of words(raw)) { const r = follow(w, tokens); if (!/^(0|auto|0px|0rem)$/.test(r.trim())) add('space', r, w); }
    } else if (/^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/.test(p)) {
      for (const w of words(raw.replace('/', ' '))) { const r = follow(w, tokens); if (!/^(0|0px)$/.test(r.trim())) add('radius', r, w); }
    } else if (/^(transition|animation)(-(duration|delay|timing-function))?$/.test(p)) {
      for (const part of topLevelSplit(raw, ',')) {
        let times = 0;
        for (const w of words(part)) {
          const r = follow(w, tokens).trim();
          if (/^-?[\d.]+m?s$/.test(r)) { times++; const ms = r.endsWith('ms') ? parseFloat(r) : parseFloat(r) * MS_PER_SECOND; const kind = p.endsWith('delay') || times === 2 ? 'delay' : 'duration'; if (ms) add('duration', `${ms}ms|${kind}|${w}`, w); }
          else if (/^(cubic-bezier\(|ease|ease-in|ease-out|ease-in-out|linear|steps\()/.test(r)) add('curve', r, w);
          else if (/^calc\(/.test(r) && /m?s\b/.test(r)) add('duration', `${r}|computed`, w);
        }
      }
    }
  }
  const lines = [`## ${name}`, '', `File: \`src/apps/${site}/dist/${site}/${site}.css\`. ${decls.length} declarations, ${tokens.size} custom properties.`, ''];
  let off = 0, total = 0;
  for (const cat of ['type', 'space', 'radius']) {
    lines.push(`### ${{ type: 'Type sizes', space: 'Space (padding, margin, gap)', radius: 'Radius' }[cat]}`, '', row(['value', 'as written', 'uses', 'step', 'action']), row(['---', '---', '---:', '---', '---']));
    for (const [value, e] of [...tally[cat]].sort((a, b) => (px(a[0])?.px ?? Infinity) - (px(b[0])?.px ?? Infinity))) {
      total += e.n;
      const r = lengthRow(cat, value, e);
      if (r.off) off += e.n;
      lines.push(r.line);
    }
    lines.push('');
  }
  lines.push('### Durations', '', 'Two tempos: the interface answers fast (`--d-1` to `--d-3`); the world is watched (`--d-4` to `--d-7`). A world\'s motion under `--d-4` is **too short**.', '',
    row(['value', 'as written', 'what it is', 'tempo', 'uses', 'step now', 'take', 'verdict']), row(['---', '---', '---', '---', '---:', '---', '---', '---']));
  for (const [key, e] of [...tally.duration].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))) {
    total += e.n;
    const [value, kind, written] = key.split('|'), ms = parseFloat(value);
    const w = kind === 'computed' ? [...e.as][0] : written, role = ROLE[w];
    const exact = SCALE.duration.find((s) => Math.abs(s[1] - ms) < HAIRLINE);
    let tempo = role ? role[0] : '?', take = role ? role[1] : (exact ? exact[0] : nearest(SCALE.duration, ms)[0]), what = role ? role[2] : '', verdict;
    if (kind === 'computed') { tempo = 'world'; take = 'spread within `--d-6`'; what = what || 'a stagger (a computed delay)'; verdict = 'keep the whole spread inside its scene\'s step'; off += e.n; }
    else if (ms >= LOOP && !role) { tempo = 'loop'; take = 'none'; what = 'a resting loop'; verdict = 'the scale has no loop; slow and small'; off += e.n; }
    else if (kind === 'delay' || take === 'none') { verdict = exact ? 'a delay on a step' : 'a delay off the scale: none, or `--d-1`'; if (!exact) off += e.n; }
    else {
      const t = MS[take], parts = [];
      if (tempo === 'world' && ms < MS[WORLD_FLOOR]) parts.push('**too short** for the world');
      else if (t && ms < t - HAIRLINE) parts.push(`too short: ${ms} → ${t} ms`);
      else if (t && ms > t + HAIRLINE) parts.push(`too long for its tempo: ${ms} → ${t} ms`);
      if (!parts.length) parts.push('on the scale'); else off += e.n;
      verdict = parts.join('; ');
    }
    lines.push(row([kind === 'computed' ? 'computed' : `${ms} ms`, '`' + w + '`', what, tempo, e.n, exact ? '`' + exact[0] + '`' : 'no step', take.startsWith('--') ? '`' + take + '`' : take, verdict]));
  }
  lines.push('', '### Curves', '', row(['curve', 'as written', 'uses', 'step', 'action']), row(['---', '---', '---:', '---', '---']));
  for (const [value, e] of tally.curve) {
    total += e.n;
    const c = curveOf(value), as = [...e.as].slice(0, AS_SHOWN).map((x) => '`' + x + '`').join(', ');
    const [step, action] = c ? mapCurve(c, value) : ['no step', 'steps(): take `--e-out`'];
    if (step === 'no step') off += e.n;
    lines.push(row(['`' + value + '`', as, e.n, step.startsWith('--') ? '`' + step + '`' : step, action]));
  }
  lines.push('', `**${name}: ${total} uses counted, ${off} off the scale.**`, '');
  if (process.argv.includes('--colours')) {
    const css = strip(readFileSync(file, 'utf8')), hex = new Map();
    for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) hex.set(m[0].toLowerCase(), (hex.get(m[0].toLowerCase()) || 0) + 1);
    lines.push('Colours: ' + [...hex].sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h}×${n}`).join(' '), '');
    lines.push('Colour tokens: ' + [...tokens].filter(([, v]) => /#[0-9a-f]{3,8}|rgb/i.test(v)).map(([k, v]) => `${k}=${v}`).join(' '), '');
  }
  return { lines, total, off };
}

const out = ['# The audit'], sums = [];
for (const [name, site] of SITES.filter(([, s]) => !ONLY || s === ONLY)) { const r = audit(name, site); out.push(...r.lines); sums.push(`${name} ${r.total}/${r.off}`); }
if (!process.argv.includes('--totals')) console.log(out.join('\n'));
console.log(`audit: ${sums.length} sites, uses/off-scale: ${sums.join(', ')}`);
