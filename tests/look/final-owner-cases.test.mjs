// The owners' final review measures the rendered subjects and their unchanged neighbours.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import { sleep } from '../lib/browser.mjs';
import { openPage } from '../../scripts/look/page.mjs';
import { builtAddress, DESKTOP, VIEWS } from './built-address.mjs';

const FRAME_DIR = process.env.OWNER_FRAMES;
const OWNER_BUILD = process.env.OWNER_BUILD;
const PLANT = process.env.OWNER_PLANT === '1';
const TOLERANCE = 1;
const NEXT_SLOTS = 3;
const RETIREMENT_COLUMNS = 4;
const CHIME_RIGHT_COLUMN = 528;
const MORNING_BUILD = process.env.OWNER_MORNING_BUILD;
const HAND_REFERENCE = new URL('./morning-hands.json', import.meta.url);
const MEASUREMENT_PRECISION = 100;
const LINK_GAP = 8;
const COMPACT_LINK_GAP = 1;
const COMPACT_LINK_MAX_WIDTH = 384;
const RULE_SCROLL = 500;
const ANIMATED_DRAWINGS = {cloudsoup:1,cloudballoon:3,cloudforest:5,cloudsunset:9};
const SUNSET_REGISTER_ENTRIES = 142;
const WAIT_ATTEMPTS = 60;
const WAIT_INTERVAL = 30;
const S3 = 'storage/amazon-s3/index.html';
const TABLE = '?state=choose';
const LADDER = '?game=ladder&state=choose';
const GAMES = [['last-card', TABLE], ['ladder', LADDER],
  ['collect', '?game=collect&state=ready'], ['flash', '?game=flash&state=pick&seats=4']];
const CHIME_LINKS = ['AWS page', 'AWS lifecycle list', 'Further reading', 'Ask AI'];
const SUNSET_DAYS = ['', '?at=2027-05'];
const SOURCE_PAGES = [
  ['cloudsoup', S3, '#amazon-s3--data-protection [data-ask-ai]'],
  ['cloudballoon', '?state=right', '.source-links-compact'],
  ['cloudforest', '?state=right', '.source-links-large'],
  ['cloudsunset', '#snowball-edge', null],
];
const RETIREMENTS = ['s3-object-lambda', 's3-select'];

const FAULTS = {
  'OX.01': '.retire.is-part {display:block !important}',
  'OX.02': '.source-link::before {content:"" !important; display:block !important; flex:0 0 var(--sign)}',
  'OX.03': '#amazon-s3--choosing {margin-block-start:5rem !important}',
  'OX.05': '#over {order:-1}',
  'OX.06': '.table[data-engine="ladder"] .table-speech {inset-inline-end:0 !important;inset-block-end:calc(100% + 8px) !important}',
  'OX.07': '.rules .rule-picture .cb::before {box-shadow:0 2px 2px black !important}',
  'OX.08': '#amazon-chime .source-links > li:last-child {flex-basis:100%}' +
    '@media (max-width:24rem) { #amazon-chime .source-links {display:flex;flex-wrap:nowrap} }',
  'OX.09': '.table[data-engine="ladder"] .seat.is-turn .hand > li:nth-child(2) { transform:translateX(-24px) }',
};

function handFaces(precision) {
  return [...document.querySelectorAll('.seat .hand')].filter(hand => hand.checkVisibility()).map(hand => {
    const cards = [...hand.querySelectorAll(':scope > li')].filter(card => card.checkVisibility());
    const faces = cards.map(card => card.getBoundingClientRect());
    const overlap = faces.slice(1).map((face, index) => Math.round(Math.max(0, faces[index].right - face.left) * precision) / precision);
    const whole = cards.flatMap((card, index) => {
      const caption = card.querySelector('.caption-text');
      if (!caption || !caption.checkVisibility()) return [];
      const range = document.createRange();
      range.selectNodeContents(caption);
      const box = caption.getBoundingClientRect();
      if (caption.scrollHeight > caption.clientHeight + 1 || caption.scrollWidth > caption.clientWidth + 1) return [];
      const boundary = faces[index + 1]?.left ?? Infinity;
      return [...range.getClientRects()].every(rect => rect.right <= Math.min(box.right + 1, boundary + 1)) ?
        [[index, caption.textContent]] : [];
    });
    const {x, y, width, height} = hand.getBoundingClientRect();
    return {id: hand.id, overlap, whole, box: [x,y,width,height]};
  });
}

function retirementRows() {
  return [...document.querySelectorAll('.retire-parts > .retire')].map(row => {
    const cells = [...row.children].map(element => element.getBoundingClientRect().toJSON());
    const link = row.querySelector('a');
    return { cells, name: row.firstElementChild.textContent.trim(), state: row.querySelector('.st').textContent.trim(),
      replacement: row.querySelector('.repl').textContent.trim(), href: link?.hash };
  });
}

function linkPaint(compactWidth) {
  return [...document.querySelectorAll('a:is(.source-link,.ask-ai-mark)')].filter(link => link.checkVisibility()).map(link => {
    const box = link.getBoundingClientRect();
    const label = link.firstElementChild.getBoundingClientRect();
    const icon = link.querySelector('svg').getBoundingClientRect();
    const {paddingLeft, paddingRight, borderLeftWidth, borderRightWidth} = getComputedStyle(link);
    const start = label.left - box.left - parseFloat(borderLeftWidth);
    const end = box.right - icon.right - parseFloat(borderRightWidth);
    return {label: link.textContent.trim(), start, end, padding: [parseFloat(paddingLeft), parseFloat(paddingRight)],
      icon: icon.width, markGap: icon.left - label.right, hasSlot: getComputedStyle(link, '::before').content !== 'none',
      stretched: Boolean(link.closest('.sec-lists')), compact: innerWidth <= compactWidth && Boolean(link.closest('.source-links-compact'))};
  });
}

function subsectionGaps() {
  const box = selector => document.querySelector(selector).getBoundingClientRect();
  const head = box('#amazon-s3--choosing > .kind-head');
  const text = box('#amazon-s3--data-protection > .settings');
  const link = box('#amazon-s3--data-protection > .ask-ai-mark');
  const facts = box('#amazon-s3--numbers > .sec-head');
  const choice = box('#amazon-s3--choosing');
  return {subsection: head.top - text.bottom - link.height, choosing: facts.top - choice.bottom};
}

function owlPlacement() {
  const owl = document.querySelector('.c-owl').getBoundingClientRect();
  const speech = document.querySelector('.owl-line').getBoundingClientRect();
  const overlaps = box => speech.left < box.right && speech.right > box.left && speech.top < box.bottom && speech.bottom > box.top;
  const tools = [...document.querySelectorAll('.tools button')].map(button => button.getBoundingClientRect());
  return { above: speech.height > 0 && speech.bottom <= owl.top && speech.left < owl.right && speech.right > owl.left,
    overTools: tools.some(overlaps), owl: owl.toJSON(), speech: speech.toJSON() };
}

function rulePaint() {
  const sheet = document.querySelector('#rules:modal');
  const cardParts = '.rule-picture, .rule-picture :is(.card, .cb, .corner, .field, .art, .sign, .effect-sign, .rule-deck-example, .rule-levels)';
  const pieces = [...sheet.querySelectorAll(cardParts)];
  const painted = [];
  for (const piece of pieces) {
    for (const pseudo of ['', '::before', '::after']) {
      const style = getComputedStyle(piece, pseudo || null);
      if (pseudo && (style.content === 'none' || style.display === 'none' || style.opacity === '0')) continue;
      const surround = piece.matches('.rule-picture, .rule-deck-example, .rule-levels');
      if ((surround && (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none')) ||
          style.boxShadow !== 'none' || style.filter !== 'none') {
        painted.push(piece.classList.value + pseudo);
      }
    }
  }
  return { painted: [...new Set(painted)], cards: sheet.querySelectorAll('.rule-picture :is(.card,.cb)').length, pieces: pieces.length };
}

function entryLinks() {
  const list = document.querySelector('#amazon-chime .card .source-links');
  const column = list.getBoundingClientRect();
  return {column: [column.left, column.width], gap: parseFloat(getComputedStyle(list).columnGap), links: [...list.querySelectorAll('a')].map(link => {
    const {top, left, right, width} = link.getBoundingClientRect();
    const preferred = link.cloneNode(true);
    preferred.style.cssText = 'position:absolute;visibility:hidden;inline-size:max-content;max-inline-size:none';
    list.append(preferred);
    const natural = preferred.getBoundingClientRect().width;
    preferred.remove();
    return {top, left, right, width, natural, fits: left >= column.left - 1 && right <= column.right + 1, label: link.textContent.trim()};
  })};
}

async function nextStops() {
  const slider = document.querySelector('input[type="range"]');
  const next = document.querySelector('.next');
  const initial = slider.value;
  const register = document.querySelector('#register');
  const subjects = [next, ...next.parentElement.children].filter(element =>
    element === next || element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_PRECEDING && !element.matches('.sky-bg'));
  subjects.push(document.querySelector('#finder'), register);
  const geometry = () => subjects.map(element => {
    const {x, y, width, height} = element.getBoundingClientRect();
    return element === register ? [x, y + scrollY, width] : [x, y + scrollY, width, height];
  });
  const first = geometry();
  const marker = document.querySelector('.next-more')?.textContent.trim();
  if (marker) return {marker};
  const changed = [];
  const counts = new Set();
  for (let stop = Number(slider.min); stop <= Number(slider.max); stop += Number(slider.step)) {
    slider.value = String(stop);
    slider.dispatchEvent(new Event('input'));
    await new Promise(resolve => requestAnimationFrame(resolve));
    const boxes = geometry();
    if (boxes.some((box, index) => box.some((value, edge) => Math.abs(value - first[index][edge]) > 1))) changed.push(stop);
    counts.add(next.querySelectorAll('li[data-end]:not([hidden])').length);
  }
  slider.value = initial;
  slider.dispatchEvent(new Event('input'));
  await new Promise(resolve => requestAnimationFrame(resolve));
  return {marker: marker ?? null, changed, counts: [...counts].sort()};
}

describe('Final owners’ remarks', () => {
  let page;
  before(() => {
    if (FRAME_DIR) mkdirSync(FRAME_DIR, {recursive:true});
  });
  beforeEach(async () => { page = await openPage(process.env.LOOK_BROWSER_PORT ?? '9752'); });
  afterEach(async () => {
    await page?.close();
    page = undefined;
  });

  const read = (probe, ...args) => page.js(`(${probe})(...${JSON.stringify(args)})`);
  async function visit(product, address, view, id) {
    const path = address.split(/[?#]/, 1)[0];
    const url = OWNER_BUILD ? new URL(product + '/' + (path || 'index.html') + address.slice(path.length), OWNER_BUILD).href :
      builtAddress(product, address);
    if (!await page.load(url, view)) throw new Error('Could not load ' + url);
    if (product === 'cloudforest' && address.includes('state=')) {
      await waitFor("#table:not([hidden]) .tools");
    }
    if (PLANT && FAULTS[id]) await read(css => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
    }, FAULTS[id]);
  }
  async function waitFor(selector) {
    for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
      if (await read(selector => document.querySelector(selector)?.checkVisibility(), selector)) return;
      await sleep(WAIT_INTERVAL);
    }
  }
  async function press(selector) {
    if (!await page.press(`document.querySelector(${JSON.stringify(selector)})`)) throw new Error('Missing control ' + selector);
  }
  async function frame(id, view, name, selector) {
    if (!FRAME_DIR) return;
    await page.settle({holdLoops:true});
    if (id === 'OX.06') await read(() => {
      for (const animation of document.querySelector('.table-speech').getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    if (selector) await read(async selector => {
      document.querySelector(selector)?.scrollIntoView({block:'center',behavior:'instant'});
      await new Promise(resolve => requestAnimationFrame(resolve));
    }, selector);
    writeFileSync(join(FRAME_DIR, `${id}-${view.width}-${name}.png`), await page.frame());
  }
  function ownerCase(id, title, check) {
    for (const view of VIEWS) it(id + ' ' + title + ' at ' + view.width, async context => {
      await check(view, id, context);
      assert.deepEqual(page.errors(), []);
    });
  }

  ownerCase('OX.01', 'retired features align four cells per row', async (view, id) => {
    await visit('cloudsoup', S3, view, id);
    const rows = await read(retirementRows);
    await frame(id, view, 'cloudsoup', '.retire-parts');
    assert.ok(rows.length === 2 && rows.every(({cells}) => cells.length === RETIREMENT_COLUMNS &&
      cells.every((cell, index) => Math.abs(cell.top - cells[0].top) <= TOLERANCE &&
        Math.abs(cell.left - rows[0].cells[index].left) <= TOLERANCE &&
        (!index || cell.left >= cells[index - 1].right - TOLERANCE))), JSON.stringify(rows));
    assert.deepEqual(rows.map(row => row.href), RETIREMENTS.map(id => '#' + id));
    assert.deepEqual(rows.map(row => row.name), ['Amazon S3 Object Lambda', 'Amazon S3 Select']);
    assert.ok(rows.every(row => row.state === 'No new customers' && row.replacement.startsWith('Move to ')));
  });

  ownerCase('OX.02', 'fitted source buttons keep even insets and stretched source buttons centre their words', async (view, id) => {
    const samples = [];
    for (const [product, address, selector] of SOURCE_PAGES) {
      await visit(product, address, view, id);
      const links = await read(linkPaint, COMPACT_LINK_MAX_WIDTH);
      await frame(id, view, product, selector);
      samples.push({product, count:links.length, stretched:links.filter(link => link.stretched).length,
        off:links.filter(({start,end,padding,icon,markGap,hasSlot,stretched,compact}) => {
          if (!icon || Math.abs(markGap - (compact ? COMPACT_LINK_GAP : LINK_GAP)) > TOLERANCE ||
              Math.abs(padding[0] - padding[1]) > TOLERANCE || hasSlot !== stretched) return true;
          return stretched ? Math.abs(start - end - icon - markGap) > TOLERANCE :
            Math.abs(start - padding[0]) > TOLERANCE || Math.abs(end - padding[1]) > TOLERANCE;
        })});
    }
    assert.ok(samples.every(({count,off}) => count > 0 && off.length === 0), JSON.stringify(samples));
    assert.ok(samples.find(sample => sample.product === 'cloudsunset').stretched > 0);
  });

  ownerCase('OX.03', 'space below subsection text fits within the space after Choosing', async (view, id) => {
    await visit('cloudsoup', S3, view, id);
    const gaps = await read(subsectionGaps);
    await frame(id, view, 'cloudsoup', '#amazon-s3--data-protection > .ask-ai-mark');
    assert.ok(gaps.subsection > 0 && gaps.subsection <= gaps.choosing + TOLERANCE, JSON.stringify(gaps));
  });

  ownerCase('OX.04', 'Cloud Forest opens End the game with Keep playing and Leave', async (view, id) => {
    await visit('cloudforest', '', view, id);
    await press('.g-open[data-game="last-card"]');
    await waitFor('#set:modal[data-page="1"]');
    await press('#set .set-next');
    await waitFor('#set:modal[data-page="2"]');
    await press('#start');
    await waitFor('#table .seat[aria-current="true"]');
    if (PLANT) await read(() => window.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      document.querySelector('#pause').click();
    }, {capture:true, once:true}));
    await press('.fam-forest');
    await waitFor('#leave:modal, #table[data-cover="paused"] #cover');
    const words = await read(() => [...document.querySelectorAll('#leave:modal h2, #leave:modal footer :is(a,button):not([hidden])')]
      .map(element => element.textContent.trim()));
    await frame(id, view, 'cloudforest');
    assert.deepEqual(words, ['End the game?', 'Keep playing', 'Leave']);
    await press('#leave [data-go="resume"]');
    await waitFor('#table[data-cover=""]');
    await press('#pause');
    await waitFor('#table[data-cover="paused"] #cover');
    assert.equal(await read(() => document.querySelector('#cover').checkVisibility()), true);
    assert.equal(await read(() => document.querySelector('#leave').open), false);
    await press('#pause');
    await waitFor('#table[data-cover=""]');
    await press('.fam-forest');
    await waitFor('#leave:modal');
    await press('#leave a');
    await waitFor('.g-open[data-game="last-card"]');
    assert.equal(await read(() => document.querySelector('#table')?.checkVisibility() ?? false), false);
  });

  ownerCase('OX.05', 'table tools read Pause, Rules, End game', async (view, id) => {
    await visit('cloudforest', TABLE, view, id);
    const order = await read(() => [...document.querySelectorAll('.tools button')]
      .map(button => [button.id, button.getBoundingClientRect().left]));
    await frame(id, view, 'cloudforest');
    assert.deepEqual(order.slice().sort((a,b) => a[1]-b[1]).map(([id]) => id), ['pause', 'rules-open', 'over']);
    assert.deepEqual(order.map(([id]) => id), ['pause', 'rules-open', 'over']);
  });

  ownerCase('OX.06', 'Ladder speech stands at its owl\u2019s left at both widths', async (view, id) => {
    await visit('cloudforest', LADDER, view, id);
    const geometry = await read(owlPlacement);
    await frame(id, view, 'ladder');
    const atLeft = geometry && geometry.speech.right <= geometry.owl.left && geometry.speech.height > 0;
    assert.ok(atLeft && !geometry.overTools, JSON.stringify(geometry));
  });

  ownerCase('OX.07', 'every card icon in every rules reading has no background plate or shadow', async (view, id, context) => {
    const readings = [];
    for (const [game, address] of GAMES) {
      for (const from of ['setup', 'play']) {
        await visit('cloudforest', from === 'setup' ? '?rules=' + game : address, view, id);
        if (from === 'play') await press('#rules-open');
        await waitFor('#rules:modal');
        readings.push({game, from, ...await read(rulePaint)});
        await frame(id, view, game + '-' + from);
        await read(top => {document.querySelector('#rules .r-body').scrollTop = top;}, RULE_SCROLL);
        await frame(id, view, game + '-' + from + '-scrolled');
      }
    }
    assert.deepEqual(readings.map(row => [row.game, row.from, row.painted]),
      readings.map(row => [row.game, row.from, []]));
    assert.ok(readings.every(row => row.cards > 0 && row.pieces >= row.cards));
    const cards = readings.reduce((total, row) => total + row.cards, 0);
    const pieces = readings.reduce((total, row) => total + row.pieces, 0);
    context.diagnostic(`${readings.length} readings, ${cards} card icons, ${pieces} elements inspected`);
  });

  ownerCase('OX.08', 'Chime source links share a row wherever their full widths fit', async (view, id) => {
    const layouts = [];
    for (const day of SUNSET_DAYS) {
      await visit('cloudsunset', day + '#amazon-chime', view, id);
      layouts.push(await read(entryLinks));
      await frame(id, view, day ? 'sunset-night' : 'sunset-dusk');
    }
    for (const {column,links,gap} of layouts) {
      const available = column[1];
      const needed = links.reduce((total, link) => total + link.natural, 0) + gap * (links.length - 1);
      const oneRow = links.every(link => Math.abs(link.top - links[0].top) <= TOLERANCE);
      assert.ok(links.every(link => link.fits && Math.abs(link.width - link.natural) <= TOLERANCE), JSON.stringify(layouts));
      if (view.width === DESKTOP.width) assert.ok(Math.abs(available - CHIME_RIGHT_COLUMN) <= TOLERANCE);
      assert.equal(oneRow, needed <= available, JSON.stringify(layouts));
    }
    for (const {links} of layouts) assert.deepEqual(links.map(link => link.label), CHIME_LINKS);
  });

  ownerCase('OX.11', 'animated artwork has a pointer cursor', async (view, id) => {
    const sites = Object.entries(ANIMATED_DRAWINGS);
    const drawings = [];
    for (const [product, count] of sites) {
      await visit(product, product === 'cloudforest' ? TABLE : '', view, id);
      const marked = await read(() => [...document.querySelectorAll('[data-animated-press]')]
        .map(drawing => [drawing.getAttribute('class'), getComputedStyle(drawing).cursor]));
      drawings.push({product, count, marked});
      await frame(id, view, product);
    }
    assert.ok(drawings.every(({count, marked}) => marked.length >= count && marked.every(([, cursor]) => cursor === 'pointer')),
      JSON.stringify(drawings));
  });

  it('OX.14 every fitting Sunset entry has one row of links at 1440', async () => {
    await visit('cloudsunset', '', DESKTOP, 'OX.14');
    const {entries, failures} = await read(tolerance => {
      for (const group of document.querySelectorAll('#register details')) group.open = true;
      const entries = [...document.querySelectorAll('#register .rows > li:has(> .row)')];
      const failures = [];
      for (const entry of entries) {
        const row = entry.querySelector(':scope > .row');
        const open = row.classList.contains('is-open');
        row.classList.add('is-open');
        const list = entry.querySelector('.card .source-links');
        if (list) {
          const items = [...list.children];
          const bounds = list.getBoundingClientRect();
          const boxes = items.map(item => item.getBoundingClientRect());
          const natural = list.cloneNode(true);
          natural.style.cssText = 'position:absolute;visibility:hidden;inline-size:max-content;max-inline-size:none;flex-wrap:nowrap';
          list.after(natural);
          const width = natural.getBoundingClientRect().width;
          natural.remove();
          const fits = boxes.every(box => box.width > 0 && box.right <= bounds.right+tolerance && box.left >= bounds.left-tolerance);
          const oneRow = boxes.every(box => Math.abs(box.top-boxes[0].top) <= tolerance);
          if (!fits || (width <= bounds.width) !== oneRow) failures.push({id:entry.id,width,available:bounds.width});
        }
        row.classList.toggle('is-open',open);
      }
      return {entries:entries.length, failures};
    }, TOLERANCE);
    assert.deepEqual(failures, []);
    assert.equal(entries, SUNSET_REGISTER_ENTRIES, 'the whole register was checked');
  });

  ownerCase('OX.21', 'only the pause window stands over the covered game', async (view, id) => {
    await visit('cloudforest', '?state=paused', view, id);
    const cover = await read(() => {
      const curtain = document.querySelector('#cover');
      const bar = document.querySelector('.fam').getBoundingClientRect();
      const bounds = curtain.getBoundingClientRect();
      return {coversViewport: bounds.top <= bar.bottom && bounds.bottom >= innerHeight &&
        bounds.left <= 0 && bounds.right >= innerWidth,
      actions:[...curtain.querySelectorAll('.pause-actions button')].map(button => button.textContent.trim()),
      duplicate:document.querySelector('.tools').checkVisibility({visibilityProperty:true}),
      clock:curtain.querySelector('time')?.textContent};
    });
    await frame(id, view, 'paused');
    assert.ok(cover.coversViewport && !cover.duplicate, JSON.stringify(cover));
    assert.deepEqual(cover.actions, ['Play on', 'Rules', 'End game']);
    assert.match(cover.clock, /\d+:\d{2}/);
  });

  ownerCase('OX.24', 'only the speaking owl takes focus among the table animals', async (view, id) => {
    await visit('cloudforest', TABLE, view, id);
    const controls = await read(() => [...document.querySelectorAll('.critter')].map(animal =>
      [animal.className, animal.tabIndex, animal.getAttribute('aria-hidden')]));
    assert.deepEqual(controls.map(([, tabIndex, hidden]) => [tabIndex, hidden]), [[0, null], [-1, 'true'], [-1, 'true']]);
    await read(() => document.querySelector('.c-owl').focus());
    await frame(id, view, 'owl-focus');
    assert.equal(await read(() => document.activeElement.matches('.c-owl')), true);
  });

  ownerCase('OX.09', 'Ladder and Collect hands overlap no more than in the morning', async (view, id) => {
    const findings = [];
    const reference = MORNING_BUILD ? {} : JSON.parse(readFileSync(HAND_REFERENCE));
    for (const [game, address] of GAMES.filter(([game]) => game === 'ladder' || game === 'collect')) {
      await visit('cloudforest', address, view, id);
      const live = await read(handFaces, MEASUREMENT_PRECISION);
      await frame(id, view, game);
      const key = game + '-' + view.width;
      const morning = MORNING_BUILD ? await readMorning(address, view, id, game) : reference[key];
      if (MORNING_BUILD && FRAME_DIR) writeFileSync(join(FRAME_DIR, 'morning-' + key + '.json'), JSON.stringify(morning, null, 2));
      for (const old of morning) {
        const hand = live.find(hand => hand.id === old.id);
        const missing = old.whole.filter(([index, label]) => !hand?.whole.some(([place, text]) => place === index && text === label));
        if (!hand || hand.overlap.length !== old.overlap.length ||
            hand.overlap.some((overlap,index) => overlap > old.overlap[index] + TOLERANCE) || missing.length) {
          findings.push({game, hand:old.id, morning:old.overlap, current:hand?.overlap, missing});
        }
      }
      if (!morning.length || morning.length !== live.length) findings.push({game, hands:live.length, morning:morning.length});
    }
    assert.deepEqual(findings, []);
  });

  async function readMorning(address, view, id, game) {
    await page.load(new URL('index.html' + address, MORNING_BUILD).href, view);
    await waitFor('#table .tools');
    const hands = await read(handFaces, MEASUREMENT_PRECISION);
    await frame(id, view, 'morning-' + game);
    return hands;
  }

  ownerCase('OX.10', 'Next to go has no ellipsis and keeps its fixed height through the full dial', async (view, id) => {
    await visit('cloudsunset', '', view, id);
    if (PLANT) await read(() => document.querySelector('.next-list').insertAdjacentHTML('beforeend', '<li class="next-more">…</li>'));
    const report = await read(nextStops);
    await frame(id, view, 'sunset-dusk', '.next');
    await visit('cloudsunset', SUNSET_DAYS[1], view, id);
    await frame(id, view, 'sunset-night', '.next');
    assert.equal(report.marker, null);
    assert.deepEqual(report.changed, []);
    assert.deepEqual(report.counts, Array.from({length: NEXT_SLOTS + 1}, (_, count) => count));
  });
});
