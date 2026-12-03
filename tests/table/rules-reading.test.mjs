// The same illustrated rules reading opens from setup and a live table.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {after, before, describe, it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {sleep} from '../lib/browser.mjs';
import {openTable} from './table-page.mjs';

const frames = process.env.RULES_FRAMES;
const games = [
  ['last-card', 'Last card', '?state=choose'],
  ['ladder', 'Ladder', '?game=ladder&state=choose'],
  ['collect', 'Collect', '?game=collect&state=ready'],
  ['flash', 'Flash cards', '?game=flash&state=pick&seats=4'],
];
const widths = [360, 1440];
const height = width => width === 360 ? 740 : 900;

async function waitForRules(page) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await page.js("document.querySelector('#rules').open")) return;
    await sleep(30);
  }
  throw new Error('The rules did not open');
}

function observeRules() {
  const sheet = document.querySelector('#rules');
  const body = sheet.querySelector('.r-body');
  const foot = sheet.querySelector('.r-foot');
  const rect = element => element.getBoundingClientRect();
  const sections = [...body.querySelectorAll('section')];
  const rows = [...body.querySelectorAll('li')];
  const marginFirst = row => {
    const picture = row.querySelector('.rule-picture');
    const text = row.querySelector('.rule-copy');
    return picture ? picture.matches('[aria-hidden=true]') && Boolean(text) &&
      rect(picture).right <= rect(text).left && rect(picture).top < rect(text).bottom :
      Boolean(text) && rect(text).left === rect(row).left && getComputedStyle(row).display.includes('list-item');
  };
  const top = rect(foot).top;
  body.scrollTop = body.scrollHeight;
  const scroll = body.scrollTop;
  const footStill = rect(foot).top === top && rect(foot).bottom <= innerHeight;
  body.scrollTop = 0;
  const paint = document.createElement('span');
  paint.style.color = 'var(--green-d)';
  sheet.append(paint);
  const leafGreen = getComputedStyle(paint).color;
  paint.remove();
  const pane = rect(sheet);
  const titleWords = document.createRange();
  titleWords.selectNodeContents(sheet.querySelector('.r-title'));
  const tableCards = [...document.querySelectorAll('#table .card, #table .corner, #table .sign')].filter(element => {
    const card = rect(element);
    return card.width && card.height && card.right > pane.left && card.left < pane.right &&
      card.bottom > pane.top && card.top < pane.bottom;
  });
  const covering = tableCards.every(element => {
    const card = rect(element);
    const x = (Math.max(card.left, pane.left) + Math.min(card.right, pane.right)) / 2;
    const y = (Math.max(card.top, pane.top) + Math.min(card.bottom, pane.bottom)) / 2;
    return sheet.contains(document.elementFromPoint(x, y));
  });
  return {
    title: sheet.querySelector('h2').textContent.trim(),
    titleLines: titleWords.getClientRects().length,
    partReady: document.querySelector('#part-error').hidden,
    prompt: sheet.querySelector('.rules-owl:not([hidden])')?.textContent.trim() ?? '',
    sections: sections.length,
    columns: new Set(sections.map(section => rect(section).left)).size,
    lists: sections.every(section => section.querySelector(':scope > ul') && !section.querySelector('ol')),
    picturesFirst: rows.length > 10 && rows.every(marginFirst),
    backs: body.querySelectorAll('.rule-picture .cb').length,
    faces: body.querySelectorAll('.rule-picture .card .corner').length,
    picturesBare: [...body.querySelectorAll('.rule-picture, .rule-deck-example, .rule-rank-marks, .rule-corner-example')]
      .every(picture => getComputedStyle(picture).backgroundColor === 'rgba(0, 0, 0, 0)' &&
        getComputedStyle(picture).boxShadow === 'none'),
    type: [...new Set(rows.map(row => getComputedStyle(row).fontSize))],
    words: rows.map(row => (row.querySelector('.rule-copy') ?? row).textContent.trim()),
    lead: body.querySelector('.r-lead')?.textContent,
    oldPrompt: sheet.textContent.includes('Old hands go straight to Next.'),
    drawings: Object.fromEntries([...body.querySelectorAll('.rule-picture svg > use')].map(use => {
      const row = use.closest('li');
      const drawing = use.closest('.rule-verdict') ?? use.parentElement;
      return [use.getAttribute('href'), { height: rect(drawing).height, valid: Boolean(document.querySelector(use.getAttribute('href'))),
        minimum: 2 * parseFloat(getComputedStyle(row).lineHeight) }];
    })),
    markers: [...new Set(rows.filter(row => !row.querySelector('.rule-picture')).map(row => getComputedStyle(row, '::marker').color))],
    leafGreen, footStill, scroll,
    opaque: getComputedStyle(sheet).backgroundColor.startsWith('rgb('),
    modal: sheet.matches(':modal'),
    backdrop: getComputedStyle(sheet, '::backdrop').backgroundColor,
    covering, overlap: tableCards.length,
  };
}

describe('Cloud Forest rules reading', () => {
  let page;
  before(async () => { page = await openPage(process.env.FOREST_BROWSER_PORT); });
  after(async () => { await page?.close(); });

  for (const width of widths) {
    describe(width + ' px', () => {
      const reading = [];
      let links;
      const opensDirectly = [];
      before(async () => {
        await openTable(page, '', width, height(width));
        links = await page.js(`[...document.querySelectorAll('.game')].map(game => {
          const rules = game.querySelector('.g-rules');
          return [game.dataset.game, rules?.textContent.trim()];
        })`);
        for (const [game, title, query] of games) {
          await openTable(page, '?screen=setup', width, height(width));
          await page.press(`document.querySelector('.g-open[data-game="${game}"]')`);
          for (let attempt=0;attempt<80 && !await page.js("document.querySelector('#set:modal')?.dataset.page === '1'");attempt++) await sleep(30);
          opensDirectly.push(await page.js("document.querySelector('#set:modal')?.dataset.page === '1' && !document.querySelector('#rules').open"));
          for (const view of ['setup', 'play']) {
            await openTable(page, view === 'setup' ? '?rules=' + game : query, width, height(width));
            if (view === 'play') await page.press("document.querySelector('#rules-open')");
            await waitForRules(page);
            if (process.env.RULES_PLANT_COVER && view === 'play') {
              await page.js("document.querySelector('#rules').style.background = 'transparent'");
            }
            reading.push({game, title, view, ...await page.js('(' + observeRules + ')()'), expectedTitle:title});
            if (frames && view === 'play') {
              await page.settle({holdLoops:true});
              mkdirSync(frames,{recursive:true});
              writeFileSync(join(frames,`FN.06-${game}-${width}.png`),await page.frame());
            }
          }
        }
      });

      it('RL.01 rules start with pictures in a single column of section lists', () => {
        assert.deepEqual(reading.map(row => Boolean(row.columns === 1 && row.sections >= 4 && row.lists &&
          row.picturesFirst && row.backs && row.faces)), Array(8).fill(true));
      });

      it('RL.02 the cards and decks have no plate behind them', () => {
        assert.deepEqual(reading.map(row => row.picturesBare), Array(8).fill(true));
      });

      it('RL.03 rules read in the requested type size with the goal and configured values', () => {
        assert.deepEqual(reading.map(row => row.type), Array(8).fill([width === 360 ? '16px' : '18px']));
        assert.deepEqual(reading.filter(row => row.view === 'setup').map(row => row.lead), [
          'Empty your hand to win.', 'Reach the top to win.', 'Fill all 5 places on your list. Your list asks for copies of one service. On a small deck, seats can share a target service.',
          'Finish with the most points.',
        ]);
        assert.match(reading.find(row => row.game === 'collect').words.join(' '), /Each seat starts with 7 cards/);
      });

      it('RL.04 the caption is the game name alone on one line', () => {
        assert.deepEqual(reading.map(row => row.titleLines), reading.map(() => 1));
        assert.deepEqual(reading.map(row => row.title), reading.map(row => row.expectedTitle));
        assert.ok(reading.every(row => !row.oldPrompt));
        assert.ok(reading.filter(row => row.view === 'play').every(row => /Play on/.test(row.prompt)));
        assert.ok(opensDirectly.every(Boolean));
      });

      it('RL.05 pictures stay beside the text while only the body scrolls', () => {
        assert.deepEqual(reading.map(row => row.picturesFirst), Array(8).fill(true));
        assert.ok(reading.every(row => row.scroll > 0 && row.footStill));
      });

      it('RL.06 every game choice offers its own Rules link', async () => {
        assert.deepEqual(links, games.map(([game]) => [game, 'Rules']));
        for (const [game, title] of games) {
          await openTable(page, '', width, height(width));
          await page.press(`document.querySelector('[data-rules="${game}"]')`);
          await waitForRules(page);
          assert.deepEqual(await page.js(`[document.querySelector('#rules h2').textContent.trim(),
            document.querySelector('#rules .r-close').textContent.trim(), Boolean(document.querySelector('#rules .r-next'))]`),
          [title, 'Close', false]);
          await page.key('Escape');
          assert.equal(await page.js('document.activeElement.dataset.rules'), game);
        }
      });

      it('RL.07 each rules reading says that setup is never refused for want of questions', () => {
        assert.deepEqual(reading.map(row => row.words.filter(line => line.includes('No setup is refused for want of questions.')).length),
          Array(8).fill(1));
      });

      it('RL.08 the six drawings come from the sprite and stand at least two lines tall', () => {
        const drawings = ['#v-ok', '#v-no', '#rule-question', '#rule-list', '#rule-board', '#rule-empty-card'];
        for (const view of ['setup', 'play']) {
          const found = Object.assign({}, ...reading.filter(row => row.view === view).map(row => row.drawings));
          assert.deepEqual(drawings.map(id => found[id]?.valid && found[id].height >= found[id].minimum), drawings.map(() => true));
        }
      });

      it('RL.09 Forest leaf green paints the bullets', () => {
        assert.deepEqual(reading.map(row => row.markers), reading.map(row => [row.leafGreen]));
      });

      it('RL.10 the opaque rules and their veil cover the entire table', () => {
        const windows = reading.filter(row => row.view === 'play');
        assert.deepEqual(windows.map(row => row.modal && row.opaque && row.covering &&
          row.backdrop !== 'rgba(0, 0, 0, 0)'), Array(4).fill(true));
        assert.ok(windows.some(row => row.overlap > 0));
        assert.ok(windows.every(row => row.partReady));
      });

      it('RL.11 Ladder explains the harder fallback and the number card’s unchanged worth', () => {
        for (const row of reading.filter(row => row.game === 'ladder')) {
          assert.match(row.words.find(line => line.includes('a simple question')) ?? '', /No simple question free\? A number card takes a harder question\. It still moves you 1 rung\./);
        }
      });
    });
  }
});
