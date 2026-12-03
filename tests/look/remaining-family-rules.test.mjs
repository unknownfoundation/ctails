// Measure the Forest card parts and drive family shortcuts on built pages at both widths.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { addressPage } from '../addresses/page.mjs';
import { reachedState } from '../addresses/registered.mjs';
import { browser } from '../lib/browser.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';

const FOREST = 'cloudforest';
const SHADOW = 'rgba(0, 0, 0, 0.32) 4px 4px 0px 0px';
const RISEN_SHADOW = 'rgba(0, 0, 0, 0.29) 7px 7px 0px 0px';
const FLIGHT_SHADOW = 'rgba(0, 0, 0, 0.2) 16px 16px 0px 0px';
const PLAYABLE = '.seat.is-turn .hand button:has([data-playable])';
const TOLERANCE = 1;
const RIM = 0.05;
const INDEX_GAP = 3;
const MILLISECONDS_PER_SECOND = 1000;
const LONG_CAPTION = 'Application integration '.repeat(6);

let tab, page;
before(async () => {
  tab = await browser(PORT, { steady: true });
  page = addressPage(tab);
});
after(async () => { await tab?.close(); });

async function open(product, address, view) {
  const preview = process.env.FAMILY_RULES_PREVIEW;
  const url = preview && product !== 'system' ? new URL(product + '/' + address, preview).href : builtAddress(product, address);
  await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
  await page.open(url);
  await tab.settle();
  if (product === 'system') {
    await page.until(() => Boolean(document.getElementById('b-motion')), url + ' did not open');
  } else {
    await page.until(reachedState, url + ' did not open', product, product + '/' + address, view.width === VIEWS[0].width);
  }
  await tab.js('document.fonts.ready.then(() => true)');
}

describe('Remaining family rules', () => {
  for (const view of VIEWS) {
    it(`FR.08 a lying card and a seat plate have one shadow at ${view.width}`, async () => {
      await open(FOREST, 'index.html?state=choose', view);
      for (const selector of ['.seat .hand .card', '.seat .plate', '.deck .cb']) {
        const shadow = await page.read(selector => getComputedStyle(document.querySelector(selector)).boxShadow, selector);
        assert.equal(shadow, SHADOW, selector);
      }
      assert.equal(await tab.js("getComputedStyle(document.querySelector('.plate .portrait img')).filter"), 'none');
    });

    it(`FR.08 a lifted and a flying card each cast one shadow at ${view.width}`, async () => {
      await open(FOREST, 'index.html?state=choose', view);
      const lifted = await page.read(selector => {
        const control = document.querySelector(selector);
        control.focus();
        return getComputedStyle(control.firstElementChild).boxShadow;
      }, PLAYABLE);
      assert.equal(lifted, RISEN_SHADOW);
      await tab.key('Enter');
      await page.until(() => Boolean(document.querySelector('.in-flight .card')), 'The card did not fly to the pile');
      const flying = await tab.js("getComputedStyle(document.querySelector('.in-flight .card')).boxShadow");
      assert.equal(flying, FLIGHT_SHADOW);
      await page.until(() => !document.querySelector('.in-flight'), 'The card did not land');
      assert.equal(await tab.js("getComputedStyle(document.querySelector('.top-card .card')).boxShadow"), SHADOW);
    });

    it(`FR.09 faces and backs share a rim and a radius at ${view.width}`, async () => {
      await open(FOREST, 'index.html?state=choose', view);
      const measured = await page.read(() => {
        const face = document.querySelector('.seat.is-turn .hand .card');
        const back = document.querySelector('.deck .cb');
        const field = face.querySelector('.field');
        return { face: getComputedStyle(face).borderRadius, back: getComputedStyle(back).borderRadius,
          rim: parseFloat(getComputedStyle(field).marginLeft), width: face.offsetWidth,
          backRim: parseFloat(getComputedStyle(back, '::before').left), backWidth: back.offsetWidth };
      });
      assert.equal(measured.face, measured.back);
      assert.ok(Math.abs(measured.rim - measured.width * RIM) <= TOLERANCE, JSON.stringify(measured));
      assert.ok(Math.abs(measured.backRim - measured.backWidth * RIM) <= TOLERANCE, JSON.stringify(measured));
    });

    it(`FR.09 a special and a joker keep the shared field and index inset at ${view.width}`, async () => {
      for (const [state, variant] of [['king', '.card[data-kind="king"]'], ['joker-ready', '.card[data-kind="joker"]']]) {
        await open(FOREST, 'index.html?state=' + state, view);
        const measured = await page.read(selector => {
          const card = [...document.querySelectorAll(selector)].find(element => element.checkVisibility());
          const field = card.querySelector('.field'), corner = card.querySelector('.corner');
          return { width: card.offsetWidth, inset: corner.offsetLeft, top: corner.offsetTop,
            rim: field.offsetLeft, rimTop: field.offsetTop };
        }, variant);
        const rim = measured.width * RIM;
        const index = rim + INDEX_GAP;
        assert.ok(measured.width > 0);
        assert.ok(Math.abs(measured.rim - rim) <= TOLERANCE, JSON.stringify(measured));
        assert.ok(Math.abs(measured.rimTop - rim) <= TOLERANCE, JSON.stringify(measured));
        assert.ok(Math.abs(measured.inset - index) <= TOLERANCE, JSON.stringify(measured));
        assert.ok(Math.abs(measured.top - index) <= TOLERANCE, JSON.stringify(measured));
      }
    });

    it(`FR.09 a Collect service icon starts at the shared inset at ${view.width}`, async () => {
      await open(FOREST, 'index.html?game=collect&state=ready', view);
      const { width, left, bottom } = await page.read(() => {
        const face = document.querySelector('.seat.is-turn .hand .card');
        const icon = face.querySelector('.caption .ib');
        return { width: face.offsetWidth, left: icon.offsetParent.offsetLeft,
          bottom: face.offsetHeight - icon.offsetParent.offsetTop - icon.offsetHeight };
      });
      const inset = width * RIM + INDEX_GAP;
      assert.ok(Math.abs(left - inset) <= TOLERANCE, JSON.stringify({ left, inset }));
      assert.ok(Math.abs(bottom - inset) <= TOLERANCE, JSON.stringify({ bottom, inset }));
    });

    it(`FR.10 a long caption is clamped inside its card at ${view.width}`, async () => {
      await open(FOREST, 'index.html?state=choose', view);
      const measured = await page.read(longCaption => {
        const caption = document.querySelector('.seat.is-turn .hand .card .caption');
        const words = caption.querySelector('.caption-text') ?? caption;
        words.textContent = longCaption;
        const style = getComputedStyle(words);
        const box = words.getBoundingClientRect();
        const face = caption.closest('.card').getBoundingClientRect();
        return { clamp: style.webkitLineClamp, overflow: style.overflow, left: box.left - face.left,
          right: face.right - box.right, bottom: face.bottom - box.bottom };
      }, LONG_CAPTION);
      assert.equal(measured.clamp, '2');
      assert.equal(measured.overflow, 'hidden');
      assert.ok([measured.left, measured.right, measured.bottom].every(value => value >= -TOLERANCE), JSON.stringify(measured));
    });

    it(`FR.11 filled and open Collect entries use their unbacked art at ${view.width}`, async () => {
      await open(FOREST, 'index.html?game=collect&state=exchanged', view);
      for (const entry of ['[data-matched]', ':not([data-matched])']) {
        const appearance = await page.read(entry => {
          const image = document.querySelector('.seat.is-turn .collect-aim li'+entry+' img');
          if (!image) return null;
          return { loaded: image.complete && image.naturalWidth > 0, backing: getComputedStyle(image.parentElement).backgroundColor,
            opacity: getComputedStyle(image).opacity, filter: getComputedStyle(image).filter };
        }, entry);
        assert.deepEqual(appearance, { loaded: true, backing: 'rgba(0, 0, 0, 0)', opacity: '1', filter: 'none' }, entry);
      }
    });

    it(`FR.26 Space presses an open reading window's action on all four sites at ${view.width}`, async () => {
      for (const [product, address, selector] of [
        ['cloudsoup', 'storage/index.html?dialog=about', '#about'],
        ['cloudballoon', 'index.html?state=home&dialog=about', '#d-about'],
        [FOREST, 'index.html?dialog=about', '#about'],
        ['cloudsunset', 'index.html?dialog=about', '#about'],
      ]) {
        await open(product, address, view);
        await tab.key(' ');
        await page.until(selector => !document.querySelector(selector).open, product + ' did not close its window', selector);
        await open(product, address, view);
        await tab.key('Escape');
        await page.until(selector => !document.querySelector(selector).open, product + ' did not close its window', selector);
      }
    });

    it(`FR.26 Escape closes Balloon's return window at ${view.width}`, async () => {
      await open('cloudballoon', 'index.html?state=question&dialog=away', view);
      await tab.key('Escape');
      await page.until(() => !document.querySelector('#d-away').open, 'Balloon stayed paused behind the return window');
    });

    it(`FR.29 Space advances Balloon after a right, wrong or timed-out answer at ${view.width}`, async () => {
      for (const state of ['right', 'wrong', 'late']) {
        await open('cloudballoon', 'index.html?state=' + state, view);
        await tab.key(' ');
        await page.until(() => document.querySelector('.world').dataset.state === 'question', 'The next question did not open after ' + state);
      }
    });

    it(`FR.27 Enter wakes the owl and Space resumes the paused table at ${view.width}`, async () => {
      await open(FOREST, 'index.html?state=paused', view);
      await tab.key('Enter');
      await page.until(() => {
        const art = document.querySelector('.pause-art[data-owl-mood="wake"]');
        return art?.querySelector('.pause-bubble').textContent.trim().length > 0;
      }, 'The owl stayed asleep');
      assert.ok(await page.read(() => {
        const bubble = document.querySelector('.pause-art[data-owl-mood="wake"] .pause-bubble');
        const box = bubble.getBoundingClientRect();
        return bubble.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.width > 0 && box.height > 0;
      }), 'The owl’s populated wake bubble is visible');
      assert.equal(await tab.js("document.querySelector('#table').dataset.cover"), 'paused');
      await tab.key(' ');
      await page.until(() => !document.querySelector('#table').dataset.cover, 'The table stayed paused');
    });

    it(`FR.07 the System motion specimen uses the family's timing at ${view.width}`, async () => {
      await open('system', 'index.html#b-motion', view);
      const duration = await page.read(millisecondsPerSecond => {
        const demo = document.querySelector('#b-motion .mv-press');
        const style = getComputedStyle(demo.querySelector('.yes .mover'));
        return { actual: parseFloat(style.transitionDuration) * millisecondsPerSecond, token: parseFloat(style.getPropertyValue('--d-1')),
          curve: style.transitionTimingFunction, familyCurve: style.transitionProperty.split(',')
            .map(() => style.getPropertyValue('--e-out').trim()).join(', ') };
      }, MILLISECONDS_PER_SECOND);
      assert.equal(duration.actual, duration.token);
      assert.equal(duration.curve, duration.familyCurve);
    });
  }
});
