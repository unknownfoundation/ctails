// The four palettes by role, read from the family's tokens (src/family/tokens/palettes.tokens.json), and the
// contrast of a pair by WCAG 2.2's formula. A product may have more than one
// block (its palette, then its verdict's colours): the blocks add up, the later value winning, as the cascade does.
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { FAMILY_SRC } from './paths.mjs';
import { warn } from './problems.mjs';

const SOURCE = join(FAMILY_SRC, 'tokens', 'palettes.tokens.json');
const BLOCK = /^\[data-product="(\w+)"\]$/;
const VEIL = 'dim';                     // the veil is a colour over the ground: measured as it falls on it
const VEIL_UNDER = 'ground';
const RGBA = /rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/;
const RGB_GROUPS = [1, 2, 3];           // the red, green and blue of RGBA's match
const ALPHA_GROUP = 4;
const HEX_SHORT = 3;
const CHANNELS = [0, 2, 4];             // where each channel starts in six hex digits
const HEX_BASE = 16;
const CHANNEL_MAX = 255;
// WCAG 2.2's relative luminance and contrast ratio
const LINEAR_KNEE = 0.04045;
const LINEAR_SLOPE = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_SCALE = 1.055;
const GAMMA = 2.4;
const WEIGHTS = [0.2126, 0.7152, 0.0722];
const FLARE = 0.05;
const RATIO_DIGITS = 1;
const EPSILON = 1e-9;                   // a ratio on its need passes

const PAL = {};
for (const item of JSON.parse(openSourceFiles().read(SOURCE, 'utf8')).items) {
  const m = item.selector && BLOCK.exec(item.selector);
  if (!m) continue;
  PAL[m[1]] = PAL[m[1]] || {};
  for (const t of item.tokens) if (t.name) PAL[m[1]][t.name.slice(2)] = t.$value;
}

const hex = (h) => { h = h.replace('#', ''); if (h.length === HEX_SHORT) h = [...h].map((c) => c + c).join(''); return CHANNELS.map((i) => parseInt(h.slice(i, i + 2), HEX_BASE)); };
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(HEX_BASE).padStart(2, '0')).join('');
const lum = (h) => {
  const c = hex(h).map((v) => { v /= CHANNEL_MAX; return v <= LINEAR_KNEE ? v / LINEAR_SLOPE : ((v + GAMMA_OFFSET) / GAMMA_SCALE) ** GAMMA; });
  return WEIGHTS.reduce((s, w, i) => s + w * c[i], 0);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + FLARE) / (y + FLARE); };
// a colour with opacity laid over another, as the eye sees it
const flatten = (rgba, under) => {
  const m = RGBA.exec(rgba);
  if (!m) { warn(`the veil ${rgba} is not rgb(r g b / a)`); return under; }
  const a = Number(m[ALPHA_GROUP]), u = hex(under);
  return toHex(RGB_GROUPS.map((i, k) => a * Number(m[i]) + (1 - a) * u[k]));
};

// a role's colour in a product; the veil as it falls on the ground
function colour(product, role) {
  const pal = PAL[product];
  if (!pal || !(role in pal)) { warn(`no role ${role} in the palette of ${product}`); return '#000000'; }
  return role === VEIL ? flatten(pal[VEIL], pal[VEIL_UNDER]) : pal[role];
}
const passes = (r, need) => r >= need - EPSILON;

const formatContrast = value => value.toFixed(RATIO_DIGITS);

export { colour, ratio, passes, formatContrast };
