// The foot of every product is a strip, not a panel: its words stand a small step of the scale from its edges and from one
// another. What the strip holds beyond its lines (the space above the first, under the last, and between them) is at most two
// steps of s-3 and one step of s-1 for each line after the first and for the button's margin.
//   node --test tests/look/foot-height.test.mjs
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { browser } from '../lib/browser.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';

const PRODUCTS = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset'];
// the scale's steps, in px: s-1 and s-3
const STEP_S1 = 4, STEP_S3 = 12;
// the least a foot holds: the words of the family, the maker's link and the button
const LEAST_LINES = 4;

function readStrip() {
  const strip = document.querySelector('.ft-in');
  const items = [...strip.children].map(item => item.getBoundingClientRect());
  const rows = [];
  for (const box of items) {
    const row = rows.find(known => Math.abs(known.top - box.top) < 1 || (box.top < known.bottom && box.bottom > known.top));
    if (row) { row.top = Math.min(row.top, box.top); row.bottom = Math.max(row.bottom, box.bottom); } else rows.push({ top: box.top, bottom: box.bottom });
  }
  const box = strip.getBoundingClientRect(), style = getComputedStyle(strip);
  return { height: box.height, lines: items.length, rowCount: rows.length, linesHeight: rows.reduce((sum, row) => sum + row.bottom - row.top, 0),
    above: rows[0].top - box.top, below: box.bottom - rows.at(-1).bottom, paddingTop: parseFloat(style.paddingTop), paddingBottom: parseFloat(style.paddingBottom) };
}

let tab;
before(async () => { tab = await browser(PORT, { settled: true, steady: true }); });
after(async () => { await tab?.close(); });

describe('The strip of words in the foot of a product', () => {
  for (const product of PRODUCTS) {
    for (const view of VIEWS) {
      it(`stands the words a small step from its edges and holds nothing else beyond them, ${product} at ${view.width}`, async () => {
        assert.ok(await tab.load(builtAddress(product, 'index.html'), view));
        const strip = await tab.js(`(${readStrip.toString()})()`);
        assert.ok(strip.lines >= LEAST_LINES, `the foot keeps its words: ${strip.lines} lines`);
        const padding = product === 'cloudsoup' ? STEP_S1 : STEP_S3;
        const gap = STEP_S1;
        assert.equal(strip.paddingTop, padding);
        assert.equal(strip.paddingBottom, padding);
        assert.ok(strip.above <= padding + 1 && strip.below <= padding + 1, `above ${strip.above}, below ${strip.below}`);
        const overhead = strip.height - strip.linesHeight;
        const bound = 2 * padding + strip.rowCount * gap;
        assert.ok(overhead <= bound + 1, `the strip holds ${overhead} px beyond its lines, more than ${bound}`);
      });
    }
  }
});
