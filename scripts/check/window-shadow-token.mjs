// Require a shadow colour token in each public product palette.
// System has no product palette.
//   node scripts/check/window-shadow-token.mjs [<site>] [--root=<folder>]
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_PRODUCTS } from '../build/places.mjs';
import { ROOT, APPS, only, read, report } from './lib.mjs';

const PALETTES = 'src/family/tokens/palettes.tokens.json';
const SHADOW = '--shadow';
const isComment = row => typeof row?.$comment === 'string';

export function readWindowShadowTokens(root, products) {
  const colors = new Map();
  const findings = [];
  let items;
  try {
    ({ items } = JSON.parse(read(join(root, PALETTES))));
    if (!Array.isArray(items)) throw new Error('expected a list of palettes');
  } catch (error) {
    return { colors, findings: [PALETTES + ': ' + error.message], palettes: 0 };
  }
  const entries = items.map((block, index) => ({ block, at: `items[${index}]` })).filter(({ block }) => !isComment(block));
  const named = entries.filter(({ block, at }) => {
    if (typeof block?.selector === 'string' && block.selector.trim()) return true;
    findings.push(`${PALETTES}: ${at} must name a palette selector`);
    return false;
  });
  if (!named.length && entries.length) return { colors, findings, palettes: 0 };
  let palettes = 0;
  for (const product of products) {
    const blocks = named.filter(({ block }) => block.selector === `[data-product="${product}"]`);
    palettes += Number(blocks.length > 0);
    const tokens = [];
    for (const { block, at } of blocks) {
      if (!Array.isArray(block.tokens)) {
        findings.push(`${PALETTES}: ${at}.tokens must be an array`);
        continue;
      }
      for (const [index, token] of block.tokens.entries()) {
        if (isComment(token)) continue;
        if (typeof token?.name !== 'string' || !token.name.trim()) findings.push(`${PALETTES}: ${at}.tokens[${index}] must name a token`);
        else if (token.name === SHADOW) tokens.push(token);
      }
    }
    const [token] = tokens;
    if (tokens.length !== 1 || token.$type !== 'color' ||
      typeof token.$value !== 'string' || !token.$value.trim()) {
      findings.push(`${PALETTES}: [data-product="${product}"] needs one ${SHADOW} colour token`);
    } else {
      colors.set(product, token.$value);
    }
  }
  return { colors, findings, palettes };
}

const [, entryFile] = process.argv;
if (entryFile && realpathSync(entryFile) === fileURLToPath(import.meta.url)) {
  if (only === 'system' && APPS.includes(only)) {
    report('window-shadow-token', [], [
      [APPS.length, 'site', undefined, 'without a product palette'],
      [0, 'product palettes'],
    ]);
  }
  const products = only ? PUBLIC_PRODUCTS.filter(product => product === only) : PUBLIC_PRODUCTS;
  const { findings, palettes } = readWindowShadowTokens(ROOT, products);
  report('window-shadow-token', findings, [[palettes, 'product palettes', products.length ? undefined : 'unknown public product']]);
}
