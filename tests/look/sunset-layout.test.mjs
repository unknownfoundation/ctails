// The register's live head and open entries are measured at the layout boundaries.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { browser } from '../lib/browser.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';

const TOLERANCE = 1;
const SERVICE_SLOTS = 3;
const THEMES = ['light', 'dark'];
const COMPACT_DESKTOP = { width: 1024, height: 900, wait: VIEWS[0].wait };
const INTERMEDIATE = { width: 768, height: 900, wait: VIEWS[0].wait };
const frames = process.env.SUNSET_LAYOUT_FRAMES;

async function readStops() {
  const dial = document.querySelector('#when');
  const initial = dial.value;
  const next = document.querySelector('.next');
  const following = [...next.parentElement.children].filter(element =>
    element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_PRECEDING && !element.matches('.sky-bg'));
  following.push(document.querySelector('#finder'));
  const box = element => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [left, top + scrollY, width, height];
  };
  const register = document.querySelector('#register');
  const subjects = [next, ...following, register];
  // The result list can gain or lose visible rows as the period labels change. Its start stays put.
  const measure = () => subjects.map(element => element === register ? box(element).slice(0, -1) : box(element));
  const before = measure();
  const changes = [];
  const counts = new Set();
  const overflow = new Set();
  for (let stop = Number(dial.min); stop <= Number(dial.max); stop += Number(dial.step)) {
    dial.value = String(stop);
    dial.dispatchEvent(new Event('input'));
    await new Promise(resolve => requestAnimationFrame(resolve));
    const measured = measure();
    if (changes.length === 0) measured.forEach((value, index) => {
      if (value.some((coordinate, edge) => Math.abs(coordinate - before[index][edge]) > 1)) {
        const element = subjects[index];
        changes.push({stop, area: element.id || element.className, before: before[index], after: value});
      }
    });
    const shown = next.querySelectorAll('li[data-end]:not([hidden])').length;
    counts.add(shown);
    const more = next.querySelector('.next-more');
    if (more && !more.hidden) overflow.add(more.textContent.trim());
  }
  dial.value = initial;
  dial.dispatchEvent(new Event('input'));
  await new Promise(resolve => requestAnimationFrame(resolve));
  return { changes, counts: [...counts].sort(), overflow: [...overflow] };
}

function readEntry() {
  const links = document.querySelector('#snowball-edge .card .source-links');
  const card = links.closest('.card');
  const box = links.getBoundingClientRect();
  const chips = [...links.querySelectorAll('a')].map(link => {
    const { left, right, top, width } = link.getBoundingClientRect();
    const style = getComputedStyle(link);
    const leading = getComputedStyle(link, '::before').content;
    const recovery = link.getAttribute('style');
    link.style.inlineSize = 'max-content';
    const natural = link.getBoundingClientRect().width;
    if (recovery === null) link.removeAttribute('style');
    else link.setAttribute('style', recovery);
    return { top, left, right, width, natural, leading, padding: parseFloat(style.paddingLeft) };
  });
  return { inRightColumn: box.left >= card.getBoundingClientRect().left + card.offsetWidth / 2,
    chips, left: box.left, right: box.right };
}

function readSchedules() {
  return [...document.querySelectorAll('.sec-lists a')].map(link => {
    const words = document.createRange();
    words.selectNodeContents(link.querySelector('span'));
    const { left, top, width } = link.getBoundingClientRect();
    const tileWidth = link.parentElement.getBoundingClientRect().width;
    return { left, top, width, tileWidth, lines: words.getClientRects().length };
  });
}

describe('Cloud Sunset register layout', () => {
  let tab;
  before(async () => { tab = await browser(PORT, { settled: true, steady: true }); });
  after(async () => { await tab?.close(); });

  function lesson(id, title, state, selector, views, check) {
    for (const view of views) for (const theme of THEMES) {
      it(`${id} ${title} at ${view.width} in ${theme}`, async () => {
        await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
        await tab.load(builtAddress('cloudsunset', state), view);
        try {
          await check(view);
        } finally {
          if (frames) {
            await tab.js(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
            await tab.settle({ holdLoops: true });
            mkdirSync(frames, { recursive: true });
            writeFileSync(join(frames, `${id}-${view.width}-${theme}.png`), await tab.frame());
          }
        }
      });
    }
  }

  lesson('FN.08', 'Next to go and the boxes below it keep their size at every stop', '', '.next', VIEWS, async () => {
    const { changes, counts, overflow } = await tab.js(`(${readStops})()`);
    assert.deepEqual(changes, []);
    assert.equal(counts.at(-1), SERVICE_SLOTS);
    assert.ok(counts.includes(0));
    assert.deepEqual(overflow, []);
  });

  lesson('FN.09', 'entry source links fit in the right column at wide widths', '#snowball-edge', '#snowball-edge .card', [...VIEWS, COMPACT_DESKTOP], async view => {
    const { inRightColumn, chips, left, right } = await tab.js(`(${readEntry})()`);
    const wide = view !== VIEWS[0];
    if (wide) assert.equal(inRightColumn, true, 'the source links are in the right column');
    assert.ok(chips.length > 1 && chips.every(chip => chip.left >= left - TOLERANCE && chip.right <= right + TOLERANCE));
    if (wide) {
      assert.ok(chips.every(chip => chip.leading === 'none' && Math.abs(chip.natural - chip.width) <= TOLERANCE));
      assert.ok(chips.slice(1).some(chip => Math.abs(chip.top - chips[0].top) <= TOLERANCE));
      if (view === COMPACT_DESKTOP) assert.ok(chips.some(chip => chip.top > chips[0].top + TOLERANCE));

    }
  });

  lesson('FN.10', 'schedule links have equal tile widths and keep a label on one line',
    '#lambda-nodejs22-x', '.sec-lists', [...VIEWS, INTERMEDIATE], async view => {
      const tiles = await tab.js(`(${readSchedules})()`);
      assert.ok(tiles.length > 1 && tiles.every(tile => Math.abs(tile.tileWidth - tiles[0].tileWidth) <= TOLERANCE && tile.width <= tile.tileWidth + TOLERANCE), JSON.stringify(tiles));
      assert.ok(tiles.every(tile => tile.lines === 1), JSON.stringify(tiles));
      const firstRow = tiles.filter(tile => Math.abs(tile.top - tiles[0].top) <= TOLERANCE);
      assert.equal(firstRow.length > 1, view === INTERMEDIATE, JSON.stringify(tiles));
    });
});
