// Observe the transition before the moving term rows clear their inline style.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { addressPage } from '../addresses/page.mjs';
import { browser } from '../lib/browser.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';

const ADDRESS = 'terms/index.html';
const TERM = '#term-nfs';
const BUTTON = TERM + ' .row-btn';
const MOTION = 'transform var(--dur-open) var(--e-out)';
const MILLISECONDS_PER_SECOND = 1000;
let tab, page;

before(async () => {
  tab = await browser(PORT, { steady: true });
  page = addressPage(tab);
});
after(async () => { await tab?.close(); });

function activeTransition() {
  const moving = [...document.querySelectorAll('.terms > li[style], footer[style]')]
    .find(element => element.style.transitionProperty.includes('transform') || element.style.transition.startsWith('transform'));
  if (!moving) return null;
  const style = getComputedStyle(moving);
  return { inline: moving.style.transition, duration: style.transitionDuration, curve: style.transitionTimingFunction,
    scaleDuration: style.getPropertyValue('--d-3'), scaleCurve: style.getPropertyValue('--e-out') };
}

describe('Soup terms motion', () => {
  for (const view of VIEWS) {
    it(`FM.05 the terms use family timing on open and close at ${view.width}`, async () => {
      const preview = process.env.FAMILY_RULES_PREVIEW;
      const url = preview ? new URL('cloudsoup/' + ADDRESS, preview).href : builtAddress('cloudsoup', ADDRESS);
      await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
      await page.open(url);
      await page.read(async () => { await document.fonts.ready; });
      await tab.settle();
      for (const opened of [true, false]) {
        assert.ok(await tab.press(`document.querySelector(${JSON.stringify(BUTTON)})`));
        const timing = await page.until(activeTransition, 'No row transition on ' + (opened ? 'open' : 'close'));
        assert.equal(timing.inline, MOTION);
        assert.equal(parseFloat(timing.duration) * MILLISECONDS_PER_SECOND, parseFloat(timing.scaleDuration));
        assert.equal(timing.curve, timing.scaleCurve.trim());
        assert.equal(await page.read(selector => document.querySelector(selector).getAttribute('aria-expanded'), BUTTON), String(opened));
        await page.until(read => read() === null, 'The inline transition was not cleared', activeTransition);
      }
      await page.read(term => { location.hash = term; }, TERM);
      await page.until(selector => document.querySelector(selector).getAttribute('aria-expanded') === 'true', 'Term anchor did not open', BUTTON);
      assert.ok(await tab.press(`document.querySelector(${JSON.stringify(BUTTON)})`));
      await page.read(() => history.back());
      await page.until(() => !location.hash, 'Back did not return to the terms list');
      await page.read(() => history.forward());
      await page.until(selector => document.querySelector(selector).getAttribute('aria-expanded') === 'true', 'Forward did not reopen the term', BUTTON);
    });
  }
});
