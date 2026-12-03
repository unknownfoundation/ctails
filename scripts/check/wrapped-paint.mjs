// Refuse line-height declarations too small for wrapped inline paint in built stylesheets.
//   node scripts/check/wrapped-paint.mjs [<site>] [--root=<folder>]
import { PUBLIC_PRODUCTS } from '../build/places.mjs';
import { readDist } from './built.mjs';
import { walk } from './html.mjs';
import { APPS, only, report } from './lib.mjs';
import { findWrappedPaintFaults } from './wrapped-paint/inspect.mjs';

const INLINE_TAGS = new Set(['a', 'abbr', 'b', 'cite', 'code', 'em', 'i', 'kbd', 'label', 'mark',
  'small', 'span', 'strong', 'sub', 'sup', 'time']);
const findings = [];
const products = APPS.filter(site => PUBLIC_PRODUCTS.includes(site));
let pagesRead = 0;
let stylesheetsRead = 0;
const systemScope = only === 'system' && APPS.includes(only);
if (!products.length && !systemScope) {
  findings.push(only ? `src/apps/${only}/dist: no product build to inspect` : 'src/apps: no public product build to inspect');
}
for (const site of products) {
  const { assets, pages } = readDist(site);
  const css = assets.filter(file => file.kind === 'css');
  if (!pages.length) findings.push(site + ': no built pages');
  if (!css.length) findings.push(site + ': no built stylesheets');
  pagesRead += pages.length;
  stylesheetsRead += css.length;
  const inlineClasses = new Set();
  const blockClasses = new Set();
  for (const { tree } of pages) for (const node of walk(tree)) {
    for (const name of node.attributes?.class?.split(/\s+/) ?? []) {
      (INLINE_TAGS.has(node.name) ? inlineClasses : blockClasses).add(name);
    }
  }
  for (const name of blockClasses) inlineClasses.delete(name);
  findings.push(...findWrappedPaintFaults(css.map(file => file.text).join('\n'), inlineClasses).map(fault => site + ' ' + fault));
}
const reads = [[pagesRead, 'built pages'], [stylesheetsRead, 'stylesheets']];
if (systemScope) reads.unshift([1, 'site', undefined, 'outside the public paint check']);
report('wrapped-paint', findings, reads);
