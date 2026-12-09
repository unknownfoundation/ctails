// The four palettes by role, read from the family's tokens (src/family/tokens/palettes.tokens.json), and the
// contrast of a pair by WCAG 2.2's formula. A product may have more than one
// block (its palette, then its verdict's colours): the blocks add up, the later value winning, as the cascade does.
import { flatten } from '../../../../scripts/build/palette-contrast.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { FAMILY_SRC } from './paths.mjs';
import { warn } from './problems.mjs';

const SOURCE = join(FAMILY_SRC, 'tokens', 'palettes.tokens.json');
const BLOCK = /^\[data-product="(\w+)"\]$/;
const VEIL = 'dim';                     // the veil is a colour over the ground: measured as it falls on it
const VEIL_UNDER = 'ground';
const PAL = {};
for (const block of JSON.parse(openSourceFiles().read(SOURCE, 'utf8')).items) {
  const selectorMatch = block.selector && BLOCK.exec(block.selector);
  if (!selectorMatch) continue;
  PAL[selectorMatch[1]] = PAL[selectorMatch[1]] || {};
  for (const token of block.tokens) if (token.name) PAL[selectorMatch[1]][token.name.slice(2)] = token.$value;
}

// a role's colour in a product; the veil as it falls on the ground
function resolveRoleColour(product, role) {
  const palette = PAL[product];
  if (!palette || !(role in palette)) { warn(`no role ${role} in the palette of ${product}`); return '#000000'; }
  return role === VEIL ? flatten(palette[VEIL], palette[VEIL_UNDER], warn) : palette[role];
}
export { resolveRoleColour };
