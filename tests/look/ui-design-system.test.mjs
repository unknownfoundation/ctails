// Measure every generated specimen and load both repository documents without a network.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { browser } from '../lib/browser.mjs';
import { ratio } from '../../src/apps/system/build/palettes.mjs';
import { DESKTOP, PHONE, PORT } from './built-address.mjs';

const PAGES = ['family', 'cloudsoup'];
const MOTION = 'no-preference';
const WAIT = 12000;
const PRODUCT_COUNT = 4;
const WINDOW_SHADOW_FLOOR = 1.15;
const SUBPIXEL = 1;
const MEASUREMENT_DIGITS = 2;
const CHANNELS = 3;
const HEX = 16;
let tab;

before(async () => { tab = await browser(PORT, { motion: MOTION, watchConsole: true }); });
after(async () => { await tab?.close(); });

async function inspectFrames({ wait }) {
  const frames = [...document.querySelectorAll('iframe')];
  for (const frame of frames) frame.loading = 'eager';
  await Promise.race([
    Promise.all(frames.map(frame => new Promise(resolve => {
      if (frame.dataset.ready) return resolve();
      const ready = new MutationObserver(() => { ready.disconnect(); resolve(); });
      ready.observe(frame, { attributes: true, attributeFilter: ['data-ready'] });
    }))),
    new Promise(resolve => setTimeout(resolve, wait)),
  ]);
  return {
    title: document.title,
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    resources: performance.getEntriesByType('resource').map(entry => entry.name),
    fonts: [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family),
    frames: frames.map(frame => {
      const figure = frame.closest('figure');
      const { contentDocument: doc, contentWindow: view } = frame;
      const caption = figure.querySelector('output');
      return {
        product: figure.dataset.product, state: figure.dataset.state,
        width: Number(frame.width), viewport: view.innerWidth, scrollWidth: doc.documentElement?.scrollWidth,
        ready: frame.dataset.ready, target: caption?.dataset.status ?? null,
        resources: view.performance.getEntriesByType('resource').map(entry => entry.name),
        failedFonts: [...doc.fonts].filter(font => font.status === 'error').length,
        images: [...doc.images].map(image => image.complete && image.naturalWidth > 0),
      };
    }),
  };
}

function inspectWindows() {
  return [...document.querySelectorAll('figure[data-state$="-open"] iframe')].map(frame => {
    const { contentDocument: doc, contentWindow: view } = frame;
    const sheet = doc.querySelector('.family-sheet');
    const row = sheet.querySelector('.family-sheet-actions');
    const actions = [...row.children].filter(action => action.checkVisibility());
    const box = element => element.getBoundingClientRect();
    const style = view.getComputedStyle(sheet);
    return {
      product: doc.documentElement.dataset.product, width: view.innerWidth,
      shape: frame.closest('figure').dataset.state, modal: sheet.matches(':modal'), actions: actions.length,
      shadow: style.boxShadow, ground: view.getComputedStyle(doc.body).backgroundColor,
      veil: view.getComputedStyle(sheet, '::backdrop').backgroundColor,
      innerLeft: box(sheet).left + parseFloat(style.paddingLeft),
      innerRight: box(sheet).right - parseFloat(style.paddingRight),
      row: { left: box(row).left, right: box(row).right, width: box(row).width, middle: (box(row).left + box(row).right) / 2 },
      sheetMiddle: (box(sheet).left + box(sheet).right) / 2,
      left: box(actions[0]).left, right: box(actions.at(-1)).right,
    };
  });
}

function colourChannels(text) {
  return text.match(/rgba?\(([^)]+)\)/)?.[1].split(/[, ]+/).map(Number);
}

const hex = rgb => '#' + rgb.slice(0, CHANNELS).map(value => Math.round(value).toString(HEX).padStart(2, '0')).join('');

function windowContrast({ shadow, ground, veil }) {
  const channels = colourChannels(veil);
  const opacity = channels[CHANNELS] ?? 1;
  const beneath = colourChannels(ground).map((value, i) => value * (1 - opacity) + channels[i] * opacity);
  return ratio(hex(colourChannels(shadow)), hex(beneath));
}

describe('Generated design system pages', () => {
  for (const site of PAGES) {
    it(`DS.06, DS.10 and DS.12 ${site} loads complete offline specimens at their declared widths`, async () => {
      await tab.send('Network.enable');
      await tab.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
      const address = new URL(`../../docs/${site}/ui-design-system.html`, import.meta.url).href;
      assert.ok(await tab.load(address, PHONE));
      const result = await tab.js(`(${inspectFrames})(${JSON.stringify({ wait: WAIT })})`);
      assert.equal(await tab.js('location.href'), address);
      assert.ok(result.title.endsWith('Design System'));
      assert.ok(result.fonts.length > 0);
      assert.equal(result.width, result.scrollWidth);
      assert.deepEqual(result.resources.filter(url => !url.startsWith('data:')), []);
      assert.ok(result.frames.some(frame => frame.width === PHONE.width));
      assert.ok(result.frames.some(frame => frame.width === DESKTOP.width));
      assert.ok(result.frames.some(frame => frame.target === 'measured'));
      for (const frame of result.frames) {
        const subject = `${frame.product} ${frame.state} ${frame.width}`;
        assert.equal(frame.ready, 'true', `${subject} ${tab.errors().join(' ')}`);
        assert.equal(frame.viewport, frame.width, subject);
        assert.ok(frame.scrollWidth <= frame.viewport, subject);
        assert.notEqual(frame.target, 'failed', subject);
        assert.ok(frame.images.every(Boolean), subject);
        assert.equal(frame.failedFonts, 0, subject);
        assert.deepEqual(frame.resources.filter(url => !url.startsWith('data:')), [], subject);
      }
      assert.deepEqual(tab.errors(), []);
      if (site === 'family') {
        const windows = await tab.js(`(${inspectWindows})()`);
        assert.equal(new Set(windows.map(window => window.product)).size, PRODUCT_COUNT);
        for (const window of windows) {
          const subject = `${window.product} ${window.shape} ${window.width}`;
          const one = window.shape === 'reading-open';
          assert.equal(window.modal, true, subject);
          assert.equal(window.actions, one ? 1 : 2, subject);
          assert.ok(windowContrast(window) > WINDOW_SHADOW_FLOOR, subject);
          assert.ok(Math.abs(window.right - window.row.right) <= SUBPIXEL, subject);
          if (one) assert.ok(Math.abs(window.right - window.innerRight) <= SUBPIXEL, subject);
          else {
            assert.ok(Math.abs(window.row.left - window.innerLeft) <= SUBPIXEL &&
              Math.abs(window.row.right - window.innerRight) <= SUBPIXEL, subject);
            assert.ok(Math.abs(window.row.middle - window.sheetMiddle) <= SUBPIXEL, subject);
            assert.ok(Math.abs(window.left - window.row.left) <= SUBPIXEL, subject);
          }
        }
      }
    });
  }
});

const productSystems = {
  cloudballoon: {
    selectors: {
      rest: '.choice:not(:disabled)',
      hover: '.choice[data-specimen-state="hover"]',
      pressed: '.choice[data-specimen-state="pressed"]',
      focus: '.choice[data-specimen-state="focus"]',
      picked: '.choice[data-state="picked"]',
      disabled: '.choice:disabled',
      'pick-two': '.choices[role="group"]',
      right: '.verdict-right',
      wrong: '.verdict-wrong',
      late: '.verdict-late',
      clock: '.timer[data-signal="none"] .timer-fig',
      'clock-warning': '.timer[data-signal="30"] .timer-fig',
      'clock-final': '.timer[data-signal="10"] .timer-fig',
      'clock-expired': '.timer[data-signal="up"]',
      report: '.end-ordinary .missed',
      summit: '.end-summit .verdict-h',
      'leave-open': '#d-leave:modal',
      'away-open': '#d-away:modal',
    },
  },
  cloudforest: {
    selectors: {
      face: '.last-card-face[data-kind="number"]',
      back: '.deck .cb',
      joker: '.last-card-face[data-kind="joker"] .art',
      special: '.last-card-face[data-kind="queen"] .effect-corner',
      turn: '.seat[aria-current="true"] .plate',
      'hand-hover': '.hand li[data-specimen-state="hover"] [data-playable]',
      'hand-pressed': '.hand .pick[data-specimen-state="pressed"]',
      'hand-focus': '.hand .pick[data-specimen-state="focus"]',
      'hand-disabled': '.hand .pick:disabled',
      'waiting-open': '.seat[data-hand-open] .hand',
      owl: '.owl-prompt',
      'tools-rest': '.tools #pause',
      'question-open': '.question-window[open] .ask',
      'answer-open': '.question-window[open] .question-verdict',
      'pause-open': '#cover .cover-owl',
      'leave-open': '#leave:modal',
    },
  },
  cloudsunset: {
    selectors: {
      rest: '.row:not(.is-open) .row-knob[aria-expanded="false"]',
      open: '.row.is-open .row-knob[aria-expanded="true"]',
      ended: '.row .row-when time',
      renamed: '.row .row-move',
      'links-rest': '.row.is-open .source-link',
      'links-focus': '.source-link[data-specimen-state="focus"]',
      'checked-day': ':root:not([data-moved]) #when',
      moved: ':root[data-moved] #back:enabled',
      'range-focus': '#when[data-specimen-state="focus"]',
      'range-pressed': '#when[data-specimen-state="pressed"]',
      'field-filled': '#q',
      'field-empty': '#find-empty',
      'tile-rest': '.cell-press',
    },
  },
};

function inspectProductFrames(selectors) {
  const payload = JSON.parse(document.querySelector('#specimen-data').textContent);
  return [...document.querySelectorAll('figure[data-specimen]')].map(figure => {
    const frame = figure.querySelector('iframe');
    const { contentDocument: doc, contentWindow: view } = frame;
    const { measure, visualState, stateSelector } = payload.specimens[Number(figure.dataset.specimen)];
    const state = figure.dataset.state;
    const visible = selector => [...doc.querySelectorAll(selector)].filter(node => {
      const box = node.getBoundingClientRect();
      return node.checkVisibility({ visibilityProperty: true }) && box.width > 0 && box.height > 0;
    });
    const subject = selectors[state] && visible(selectors[state]);
    const box = measure && visible(measure.selector)[0]?.getBoundingClientRect();
    const forced = visualState && stateSelector && [...doc.querySelectorAll(stateSelector)].some(node =>
      visualState === 'disabled' ? node.matches(':disabled,[aria-disabled="true"]') : node.dataset.specimenState === visualState);
    return {
      state, width: view.innerWidth, module: figure.dataset.module, declared: measure,
      measured: box?.height ?? 0,
      subject: subject?.length ?? null,
      forced: forced ?? null,
      field: state === 'field-filled' ? doc.querySelector('#q').value : null,
    };
  });
}

describe('DT.05 product specimens at desktop and phone widths', () => {
  for (const [site, { selectors }] of Object.entries(productSystems)) {
    it(`DT.05 ${site} renders its own parts and their named states`, async () => {
      const address = new URL(`../../docs/${site}/ui-design-system.html`, import.meta.url).href;
      await tab.send('Network.enable');
      await tab.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*'] });
      assert.ok(await tab.load(address, PHONE));
      assert.match(await tab.js('document.title'), /Design System$/);
      const result = await tab.js(`(${inspectFrames})(${JSON.stringify({ wait: WAIT })})`);
      assert.ok(result.fonts.length > 0);
      assert.equal(result.width, result.scrollWidth);
      assert.ok(result.frames.length > 0);
      assert.deepEqual(result.resources.filter(url => !url.startsWith('data:')), []);
      assert.deepEqual(tab.errors(), []);
      for (const frame of result.frames) {
        const subject = `${site} ${frame.state} ${frame.width}`;
        assert.equal(frame.ready, 'true', subject);
        assert.equal(frame.viewport, frame.width, subject);
        assert.ok(frame.scrollWidth <= frame.viewport, subject);
        assert.ok(frame.images.every(Boolean), subject);
        assert.equal(frame.failedFonts, 0, subject);
        assert.equal(frame.target, 'measured', subject);
        assert.deepEqual(frame.resources.filter(url => !url.startsWith('data:')), [], subject);
      }
      const frames = await tab.js(`(${inspectProductFrames})(${JSON.stringify(selectors)})`);
      for (const frame of frames) {
        const subject = `${site} ${frame.state} ${frame.width}`;
        assert.ok(frame.declared, subject);
        assert.ok(Number(frame.measured.toFixed(MEASUREMENT_DIGITS)) >= frame.declared.floor,
          `${subject}: ${frame.declared.selector} measures ${frame.measured}, floor ${frame.declared.floor}`);
        assert.notEqual(frame.subject, 0, subject);
        assert.notEqual(frame.forced, false, subject);
        if (frame.field !== null) assert.ok(frame.field.length, subject);
      }
      for (const state of new Set([...Object.keys(selectors), ...frames.map(frame => frame.state)])) {
        assert.deepEqual(frames.filter(frame => frame.state === state).map(frame => frame.width).sort((a, b) => a - b),
          [PHONE.width, DESKTOP.width], `${site} ${state}`);
      }
      assert.deepEqual(tab.errors(), []);
    });
  }
});

it('DT.09 opening specimen dialogs leaves the first Tab at the document skip link', async () => {
  for (const site of [...PAGES, ...Object.keys(productSystems)]) {
    const address = new URL(`../../docs/${site}/ui-design-system.html`, import.meta.url).href;
    assert.ok(await tab.load(address, PHONE), site);
    const result = await tab.js(`(${inspectFrames})(${JSON.stringify({ wait: WAIT })})`);
    assert.ok(result.frames.length && result.frames.every(frame => frame.ready === 'true'), site);
    await tab.key('Tab');
    assert.equal(await tab.js('document.activeElement.getAttribute("href")'), '#main', site);
    await tab.key('Enter');
    assert.equal(await tab.js('location.hash'), '#main', site);
  }
});
