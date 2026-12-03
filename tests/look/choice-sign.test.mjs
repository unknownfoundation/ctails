// A verdict is never told by colour alone: the mark of a row that was right and the mark of a row that was wrong each hold a
// sign of their own, of the same size and place whatever the height of the row. The test takes the colour out by giving
// both verdicts one ground and reads the pixels of the two marks.
//   node --test tests/look/choice-sign.test.mjs
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { browser } from '../lib/browser.mjs';
import { where } from '../lib/pixels.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';

// the states that show a row that was right, one that was wrong and the right answer not picked
const WRONG_STATE = 'index.html?state=wrong', RIGHT_STATE = 'index.html?state=right';
// one ground for both verdicts, so that the only thing left to tell them apart is the sign itself
const ONE_GROUND = '.choices { --right: #808080; --right-ink: #ffffff; --wrong: #808080; --wrong-ink: #ffffff; }';
// a sign is a few strokes in a mark of 24 px: fewer pixels than this is a mark with nothing in it
const LEAST_SIGN_PIXELS = 20;
const CENTRE_TOLERANCE = 0.5;

function markOf(state) {
  const row = document.querySelector(`.choice[data-state="${state}"]`);
  if (!row) return null;
  row.scrollIntoView({ block: 'center', behavior: 'instant' });
  const mark = row.querySelector('.choice-mark').getBoundingClientRect();
  const drawn = row.querySelector('.choice-sign');
  if (!drawn) return { hasSign: false };
  const sign = drawn.getBoundingClientRect();
  return { hasSign: true, x: mark.left + scrollX, y: mark.top + scrollY, width: mark.width, height: mark.height,
    glyph: [...drawn.querySelectorAll('use')].find(use => getComputedStyle(use).display !== 'none')?.getAttribute('href'),
    signSize: [sign.width, sign.height].join('x'), off: [sign.left + sign.width / 2 - (mark.left + mark.width / 2), sign.top + sign.height / 2 - (mark.top + mark.height / 2)] };
}

let tab;
before(async () => { tab = await browser(PORT, { settled: true, steady: true }); });
after(async () => { await tab?.close(); });

async function readMarks(address, view, states) {
  assert.ok(await tab.load(builtAddress('cloudballoon', address), view));
  await tab.js(`document.head.insertAdjacentHTML('beforeend', '<style>${ONE_GROUND}</style>')`);
  const marks = {};
  for (const state of states) {
    const mark = await tab.js(`(${markOf.toString()})(${JSON.stringify(state)})`);
    assert.ok(mark, `a row in the state ${state} at ${address}`);
    assert.equal(mark.hasSign, true, `the mark of a ${state} row holds a sign`);
    const clip = { x: mark.x, y: mark.y, width: mark.width, height: mark.height, scale: 1 };
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png', clip });
    await tab.js(`document.head.insertAdjacentHTML('beforeend', '<style id="no-sign">.choice-sign { display: none !important; }</style>')`);
    const bare = await tab.send('Page.captureScreenshot', { format: 'png', clip });
    await tab.js(`document.getElementById('no-sign').remove()`);
    marks[state] = { ...mark, png: Buffer.from(data, 'base64'), bare: Buffer.from(bare.data, 'base64') };
  }
  return marks;
}

describe('The mark of a choice that was right or wrong', () => {
  for (const view of VIEWS) {
    it(`differs by its sign alone, with both verdicts on one ground, at ${view.width}`, async () => {
      const { wrong, answer } = await readMarks(WRONG_STATE, view, ['wrong', 'answer']);
      const difference = where(wrong.png, answer.png);
      assert.ok(difference, 'the two marks are of one size');
      assert.ok(difference.pixels >= LEAST_SIGN_PIXELS, `the wrong mark and the right one differ in ${difference.pixels} pixels`);
      for (const [name, mark] of Object.entries({ wrong, answer })) {
        assert.ok(where(mark.png, mark.bare).pixels >= LEAST_SIGN_PIXELS, `the ${name} mark's sign is drawn in ${where(mark.png, mark.bare).pixels} pixels`);
      }
    });

    it(`gives a right row and a wrong row a sign each, of one size and in the middle of the mark, at ${view.width}`, async () => {
      const wrongView = await readMarks(WRONG_STATE, view, ['wrong', 'answer']);
      const rightView = await readMarks(RIGHT_STATE, view, ['right']);
      const signs = [wrongView.wrong, wrongView.answer, rightView.right];
      assert.equal(new Set(signs.map(mark => mark.signSize)).size, 1, signs.map(mark => mark.signSize).join(' '));
      for (const mark of signs) {
        assert.ok(Math.abs(mark.off[0]) <= CENTRE_TOLERANCE && Math.abs(mark.off[1]) <= CENTRE_TOLERANCE, `centre off by ${mark.off}`);
        assert.ok(mark.signSize !== '0x0');
      }
      assert.equal(wrongView.answer.glyph, '#choice-right');
      assert.equal(rightView.right.glyph, '#choice-right');
      assert.equal(wrongView.wrong.glyph, '#choice-wrong');
      assert.ok(where(rightView.right.png, rightView.right.bare).pixels >= LEAST_SIGN_PIXELS,
        'the picked right row draws its sign');
    });
  }
  it('draws the same right and wrong glyphs in the System specimen', async () => {
    assert.ok(await tab.load(builtAddress('system', 'index.html#cloudballoon-p-verdict'), VIEWS[0]));
    const rows = await tab.js(`[...document.querySelectorAll('#cloudballoon-p-verdict .choice')].map(choice => ({
      state: choice.dataset.state,
      glyph: [...choice.querySelectorAll('.choice-sign use')].find(use => getComputedStyle(use).display !== 'none')?.getAttribute('href'),
      width: choice.querySelector('.choice-sign').getBoundingClientRect().width,
    }))`);
    assert.deepEqual(rows.map(({ state, glyph }) => [state, glyph]),
      [['answer', '#choice-right'], ['wrong', '#choice-wrong'], ['right', '#choice-right']]);
    assert.ok(rows.every(({ width }) => width > 0));
  });

});
