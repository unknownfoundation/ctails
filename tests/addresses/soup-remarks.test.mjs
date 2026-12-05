// Read the owners’ Cloud Soup cases on the built pages at the phone and desktop widths.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { browser, viewsOf } from '../lib/browser.mjs';
import { plantSoupRemarkFault } from './soup-remark-faults.mjs';

const builtSoup = new URL('../../src/apps/cloudsoup/dist/cloudsoup/', import.meta.url);
const root = new URL(process.env.SOUP_URL ?? builtSoup);
const DEFAULT_PORT = 9862;
const PHONE = 360;
const LOAD_WAIT = 180;
const DRAWER_WAIT = 240;
const SEARCH_WAIT = 150;
const PRESS_WAIT = 120;
const CLEAR_WAIT = 100;
const SIDEBAR_SETTLE = 1200;
const SCROLL_QUIET = 100;
const CYCLE_LENGTH = 4;
const NOT_FOUND = 404;
const LIST_GAP = 8;
const SCROLL_SETTLE = 1200;
const SCROLL_SAMPLE = 100;
const port = Number(process.env.SOUP_TEST_PORT ?? DEFAULT_PORT);
const frames = process.env.SOUP_FRAMES;
const plant = process.env.SOUP_PLANT_FAULTS === '1';
const storage = 'storage/index.html';
const s3 = 'storage/amazon-s3/index.html';
const checked = 'analytics/amazon-datazone/index.html';
const removed = [
  'analytics/data-lake/index.html',
  'compute/serverless-api/index.html',
  'compute/three-tier-web-application/index.html',
  'generative-ai/rag-application/index.html',
  'machine-learning/agent-with-tools/index.html',
  'management/central-log-archive/index.html',
  'management/multi-account-landing-zone/index.html',
  'networking/multi-region-failover/index.html',
  'security/protected-web-front-door/index.html',
];
const tolerance = 1;
let tab;

before(async () => { tab = await browser(port, { settled: true, steady: true }); });
after(async () => { await tab?.close(); });

async function read(measure, ...args) {
  const result = await tab.send('Runtime.evaluate', {
    expression: `(${measure})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result.value;
}

async function capture(id, width, selector) {
  if (!frames) return;
  await read(async selector => {
    const target = selector?.split(' | ').map(part => document.querySelector(part)).find(Boolean);
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
    const images = [...document.images].filter(img => img.getBoundingClientRect().top < innerHeight && img.checkVisibility());
    await Promise.all(images.map(async img => {
      try { await img.decode(); }
      catch (error) { throw new Error('Could not decode ' + img.currentSrc, { cause: error }); }
    }));
  }, selector ?? null);
  await tab.settle({ holdLoops: true });
  mkdirSync(frames, { recursive: true });
  writeFileSync(join(frames, `${id}-${width}.png`), await tab.frame());
}

async function search(width, value) {
  if (width === PHONE) await tab.act({ press: '#search-open' }, CLEAR_WAIT);
  await tab.act({ type: '#find', text: value }, SEARCH_WAIT);
  await read(async () => {
    while (document.querySelector('#drop').dataset.partState === 'loading') {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  });
}

function remark(id, title, page, check, frame) {
  test(`${id} ${title}`, async context => {
    for (const [, width, height] of viewsOf('360,1440')) {
      await context.test(`at ${width}px`, async () => {
        await tab.load(new URL(page, root).href, { width, height, wait: LOAD_WAIT });
        if (plant) await read(plantSoupRemarkFault, id);
        try { await check(width); }
        finally { await capture(id, width, frame); }
      });
    }
  });
}

remark('SP.01', 'group tiles cycle from green to yellow, blue and red', storage, async () => {
  const colours = await read(() => [...document.querySelectorAll('.ov-grp')].map(tile => getComputedStyle(tile).backgroundColor));
  assert.deepEqual(colours.slice(0, CYCLE_LENGTH), ['rgb(42, 110, 0)', 'rgb(255, 212, 0)', 'rgb(31, 109, 194)', 'rgb(196, 55, 26)']);
});

remark('SP.02', 'the area plate and sidebar area row share a colour and the service rows are clear', storage, async width => {
  if (width === PHONE) await tab.act({ press: '#services' }, DRAWER_WAIT);
  const measured = await read(() => {
    const paint = node => getComputedStyle(node).backgroundColor;
    const plate = document.querySelector('.ov-head .plate');
    const area = document.querySelector('.aa.is-current > .go-aa');
    return { title: paint(plate), area: paint(area), services: [...document.querySelectorAll('.side .go')].map(paint) };
  });
  assert.equal(measured.title, 'rgb(31, 109, 194)');
  assert.equal(measured.area, measured.title);
  assert.ok(measured.services.length && measured.services.every(service => service === 'rgba(0, 0, 0, 0)'));
});

remark('SP.03', 'service tiles have no external button and their service card still links to AWS', storage, async width => {
  assert.deepEqual(await read(() => [...document.querySelectorAll('.ov-grp :is(button,[role=button],a[target=_blank])')].map(node => node.outerHTML)), []);
  const [, , height] = viewsOf(String(width))[0];
  await tab.load(new URL(s3, root).href, { width, height, wait: LOAD_WAIT });
  assert.match(await read(() => document.querySelector('.source-list-link').href), /^https:\/\/docs\.aws\.amazon\.com\//);
});

remark('SP.04', 'former typical system addresses have no page and the area has no system section', 'compute/index.html', async () => {
  assert.equal(await read(() => document.querySelectorAll('.system-links, a[href*="serverless-api"]').length), 0);
  for (const address of removed) {
    const destination = new URL(address, root);
    if (destination.protocol === 'file:') assert.equal(existsSync(destination), false, address);
    else assert.equal((await fetch(destination, { method: 'HEAD' })).status, NOT_FOUND, address);
  }
}, '.system-links | #foot');

remark('SP.05', 'AWS sources show the full address with a family list gap', s3, async () => {
  const measured = await read(() => [...document.querySelectorAll('.source-list-link')].map(link => {
    const row = link.parentElement;
    const style = getComputedStyle(row);
    return { text: link.querySelector('.source-address').textContent, href: link.href, gap: style.columnGap, listGap: style.getPropertyValue('--list-gap').trim() };
  }));
  assert.ok(measured.length && measured.every(row => row.text === row.href), JSON.stringify(measured.slice(0, 2)));
  assert.ok(measured.every(row => parseFloat(row.gap) === LIST_GAP), 'The family list gap is 8px');
}, '.source-list-link');

remark('SP.06', 'the documentation date is under the service mascot and aligned right', checked, async () => {
  const stamp = await read(() => {
    const date = document.querySelector('.checked-on');
    return [date.textContent.trim(), !!date.closest('.svc-head'), getComputedStyle(date).textAlign];
  });
  assert.match(stamp[0], /^Based on AWS documentation of \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  assert.ok(stamp[1]);
  assert.match(stamp[2], /^(end|right)$/);
}, '.svc-head');

remark('SP.07', 'footer rows and inside edges use the small spacing step', storage, async () => {
  const spacing = await read(() => {
    const s = getComputedStyle(document.querySelector('.ft-in'));
    const scene = getComputedStyle(document.querySelector('.ft-scene'));
    return [s.rowGap, s.paddingTop, s.paddingBottom, scene.paddingTop];
  });
  assert.deepEqual(spacing, ['4px', '4px', '4px', '4px']);
}, '#foot');

remark('SP.08', 'Search the web ends its section as a Mark button', s3, async () => {
  const links = await read(() => [...document.querySelectorAll('[data-web-search]')].map(link => [
    link.matches('a.web-search-mark'), link === link.closest('.sec').lastElementChild,
  ]));
  assert.ok(links.length && links.every(link => link.every(Boolean)), JSON.stringify(links));
}, '[data-web-search]');

remark('SP.09', 'sidebar areas have equal inset on both sides', storage, async width => {
  if (width === PHONE) await tab.act({ press: '#services' }, DRAWER_WAIT);
  const [left, right] = await read(() => {
    const bounds = node => node.getBoundingClientRect();
    const row = bounds(document.querySelector('.aa.is-current > .go-aa'));
    const sidebar = bounds(document.querySelector('#side'));
    return [row.left - sidebar.left, sidebar.right - row.right];
  });
  assert.ok(left > 0 && Math.abs(left - right) <= tolerance, `left ${left}px, right ${right}px`);
});

remark('SP.10', 'the maker link icon starts 8px after the label', storage, async () => {
  assert.equal(await read(() => getComputedStyle(document.querySelector('.ft-maker .out')).marginInlineStart), '8px');
}, '#foot');

remark('SP.11', 'empty search spans its content column and centres the drawing and words', storage, async width => {
  await search(width, 'zzzxxyy');
  const measured = await read(phone => {
    const empty = document.querySelector('#empty');
    const foot = document.querySelector('#foot');
    const area = width => width === phone ? document.querySelector('#search') : document.querySelector('#drop');
    const bounds = document.querySelector('#drop').parentElement.getBoundingClientRect();
    const host = area(innerWidth);
    const style = getComputedStyle(host);
    const box = empty.getBoundingClientRect();
    return { width: box.width, expected: Math.min(bounds.width, parseFloat(style.maxWidth) || bounds.width) - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      foot: foot.getBoundingClientRect().width, text: getComputedStyle(empty).textAlign };
  }, PHONE);
  assert.ok(Math.abs(measured.width - measured.expected) <= tolerance, JSON.stringify(measured));
  assert.equal(measured.text, 'center');
}, '#empty');

remark('SP.12', 'the icon-only search cross shares the field border width and clears input', storage, async width => {
  await search(width, 's3');
  const clear = await read(() => {
    const button = document.querySelector('#find-clear');
    const path = button.querySelector('path');
    return [button.innerText.trim(), button.getAttribute('aria-label'), path && getComputedStyle(path).strokeWidth,
      getComputedStyle(document.querySelector('.find .field'), '::before').borderTopWidth];
  });
  assert.equal(clear[0], '');
  assert.ok(clear[1] && clear[2] === clear.at(-1));
  await tab.act({ press: '#find-clear' }, PRESS_WAIT);
  assert.deepEqual(await read(() => [document.querySelector('#find').value, document.activeElement.id]), ['', 'find']);
  if (frames) await tab.act({ type: '#find', text: 's3' }, SEARCH_WAIT);
}, '#find');

remark('SP.13', 'keyboard focus draws a black ring and a separate paper gap', s3, async () => {
  await tab.key('Tab');
  const rings = await read(() => [...document.querySelectorAll('.marks a, .soup-bar a, [data-web-search]')].map(button => {
    button.focus({ preventScroll: true });
    const style = getComputedStyle(button);
    return [style.outlineColor, style.outlineStyle, style.boxShadow];
  }));
  assert.ok(rings.length && rings.every(([colour, style, shadow]) => colour === 'rgb(0, 0, 0)' && style === 'solid' && shadow.includes('255, 255, 255')), JSON.stringify(rings));
  await read(() => document.querySelector('.marks a[data-kind=choose]').focus({ preventScroll: true }));
}, '.marks');

remark('SP.14', 'a returning tab keeps the scroll position and a pointer click reaches its target', s3, async () => {
  const link = '.source-list-link';
  const position = await read(selector => {
    const target = document.querySelector(selector);
    target.focus({ preventScroll: true });
    scrollBy(0, target.getBoundingClientRect().top + 2);
    return scrollY;
  }, link);
  const { targetId } = await tab.send('Target.createTarget', { url: 'about:blank', background: false });
  try {
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    await tab.send('Target.activateTarget', { targetId });
    await tab.send('Page.bringToFront');
    const restored = await read(() => scrollY);
    assert.ok(Math.abs(restored - position) <= tolerance, `Focus restoration moved the reading position from ${position}px to ${restored}px`);
  } finally {
    await tab.send('Target.closeTarget', { targetId });
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  }
  const point = await read(() => {
    const r = document.querySelector('.marks a').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  for (const type of ['mousePressed', 'mouseReleased']) {
    await tab.send('Input.dispatchMouseEvent', { ...point, type, button: 'left', clickCount: 1 });
  }
  assert.equal(await read(() => location.hash), '#amazon-s3--rules');
});

remark('SP.15', 'section menu buttons fit their labels and the Cost diamond is yellow', s3, async () => {
  const measured = await read(() => {
    const buttons = [...document.querySelectorAll('.marks a')];
    const menu = document.querySelector('.marks ul');
    return [getComputedStyle(buttons.at(-1).querySelector('.mark'), '::before').backgroundColor, menu.getBoundingClientRect().width,
      buttons.map(button => button.getBoundingClientRect().width)];
  });
  assert.equal(measured[0], 'rgb(255, 212, 0)');
  assert.ok(new Set(measured[2]).size > 1 && measured[2].reduce((sum, width) => sum + width, 0) <= measured[1]);
}, '.marks');

remark('SP.16', 'area tiles and their page have no service reading-order buttons', storage, async () => {
  assert.equal(await read(() => document.querySelectorAll('.overview button, .overview [role=button], #bar .step').length), 0);
}, '#bar | #foot');

remark('SP.17', 'the card group is an unfocusable plain heading', s3, async () => {
  const group = await read(() => {
    const node = document.querySelector('.soup-tabs');
    return [node.textContent.trim(), node.matches('h2, h3'), !!node.querySelector('a,button,[tabindex]'), node.tabIndex];
  });
  assert.deepEqual(group, ['Object', true, false, -1]);
}, '.svc-head');

remark('SP.18', 'the alternatives section is absent and service navigation remains', s3, async () => {
  assert.equal(await read(() => document.querySelectorAll('.sec[data-form="else"]').length), 0);
  assert.ok(await read(() => document.querySelector('#bar .step') && document.querySelector('.side .go')));
}, '.sec[data-form=else] | .panel[data-kind=choose] .kind-head');

remark('SP.19', 'Facts uses the section and Parts heading hierarchy without a table or rule', s3, async () => {
  const measured = await read(() => {
    const facts = document.querySelector('.facts');
    const title = facts.querySelector('.sec-head > *');
    const heading = facts.querySelector('.fig-label, .pair-nm');
    const part = document.querySelector('.panel[data-kind=parts] .pair-nm');
    return [title.tagName, heading.tagName, part.tagName, getComputedStyle(heading).font === getComputedStyle(part).font,
      getComputedStyle(facts).borderTopWidth, !!facts.querySelector('table')];
  });
  assert.deepEqual(measured, ['H3', 'H4', 'H4', true, '0px', false]);
}, '.facts');

remark('SP.20', 'reading-order buttons fit the card and sit equally far from the content and footer', s3, async () => {
  const result = await read(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const card = box('.col-main');
    const footer = box('#foot');
    const buttons = [...document.querySelectorAll('#bar .step')].map(node => node.getBoundingClientRect().toJSON());
    return { card: card.toJSON(), buttons, above: Math.min(...buttons.map(button => button.top)) - card.bottom,
      below: footer.top - Math.max(...buttons.map(button => button.bottom)) };
  });
  assert.ok(result.buttons.length === 2 && result.buttons.every(button => button.left >= result.card.left - tolerance &&
    button.right <= result.card.right + tolerance && button.width < result.card.width - tolerance), JSON.stringify(result.buttons));
  assert.ok(Math.abs(result.above - result.below) <= tolerance, JSON.stringify({ above: result.above, below: result.below }));
}, '#bar');

test('SP.21 a sidebar click keeps one document and moves to its heading once', async context => {
  for (const [, width, height] of viewsOf('360,1440')) {
    for (const [page, selector, target] of [
      [storage, '#side .go-aa[aria-current="page"]', '#storage--name'],
      [s3, '#side .go[aria-current="page"]', '#amazon-s3--name'],
    ]) {
      await context.test(page + ' at ' + width, async observation => {
        await tab.load(new URL(page, root).href, { width, height, wait: LOAD_WAIT });
        await read(async phone => {
          await document.fonts.ready;
          scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
          if (phone) document.querySelector('#services').click();
        }, width === PHONE);
        await tab.settle();
        await read((selector, target, plant) => {
          const link = document.querySelector(selector);
          const heading = document.querySelector(target);
          link.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          if (plant) link.addEventListener('click', event => event.stopPropagation(), { once: true });
          const frames = [];
          const collect = () => {
            const { top, bottom, left, width, height } = heading.getBoundingClientRect();
            const marks = document.querySelector('.marks')?.getBoundingClientRect();
            frames.push({ time: performance.now(), scroll: scrollY, top, bottom, left, width, height,
              inset: marks?.top <= 0 ? marks.bottom : 0 });
          };
          window.name = '';
          collect();
          addEventListener('pagehide', () => { collect(); window.name = JSON.stringify(frames); }, { once: true });
          let frameRequest;
          function measure() { collect(); frameRequest = requestAnimationFrame(measure); }
          frameRequest = requestAnimationFrame(measure);
          window.sidebarClick = () => { cancelAnimationFrame(frameRequest); return frames; };
        }, selector, target, plant);
        await tab.act({ press: selector }, SIDEBAR_SETTLE);
        const trace = await read(() => ({
          sameDocument: Boolean(window.sidebarClick),
          frames: window.sidebarClick?.() ?? JSON.parse(window.name || '[]'),
        }));
        observation.diagnostic(JSON.stringify(trace));
        assert.ok(trace.sameDocument && trace.frames.length > 2, 'The current sidebar link must stay in the document');
        const [start] = trace.frames;
        const end = trace.frames.at(-1);
        const delta = end.scroll - start.scroll;
        const visible = start.top >= start.inset - tolerance && start.bottom <= height + tolerance;
        const moves = trace.frames.filter((frame, index) => index > 0 && frame.scroll !== trace.frames[index - 1].scroll);
        assert.equal(moves.length === 0, visible);
        if (!visible) assert.ok(moves.length > 1, 'An out-of-view heading needs a gradual move');
        for (const [index, frame] of trace.frames.entries()) {
          const preceding = trace.frames[index - 1];
          assert.ok(Math.abs(frame.scroll + frame.top - start.scroll - start.top) <= tolerance &&
            Math.abs(frame.left - start.left) <= tolerance &&
            Math.abs(frame.width - start.width) <= tolerance && Math.abs(frame.height - start.height) <= tolerance);
          if (preceding) assert.ok((frame.scroll - preceding.scroll) * Math.sign(delta) >= -tolerance);
        }
        assert.ok(moves.every((frame, index) => index === 0 || frame.time - moves[index - 1].time < SCROLL_QUIET));
        assert.ok(end.top >= end.inset - tolerance && end.bottom <= height + tolerance);
        assert.ok(!moves.length || end.time - moves.at(-1).time >= SCROLL_QUIET);
        if (page === s3) await capture('SP.21', width);
      });
    }
  }
});
