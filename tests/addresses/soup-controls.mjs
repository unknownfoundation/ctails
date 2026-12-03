// Work the painted faces and their targets on actual Soup pages.
import assert from 'node:assert/strict';

const STORAGE = 'storage/index.html';
const AURORA = 'databases/amazon-aurora/index.html';
const LONG_TITLE = 'storage/aws-elastic-disaster-recovery/index.html';
const ASK_AI = '.panel .ask-ai-mark';
const SOURCE = '.source-list-link';
const FIELD = '#search .field';
const INK = 'rgb(16, 19, 28)';
const BLACK = 'rgb(0, 0, 0)';
const INK_PIXEL = [16, 19, 28, 255];
const MARK_HEIGHT = 32;
const BUTTON_HEIGHT = 44;
const MARK_REACH = 21;
const TERM_BUTTON_SAMPLE = 2;
const FOCUS_WIDTH = 3;
const FOCUS_OFFSET = 2;
const UPPER_RING_SAMPLE = 4;
const LOWER_RING_SAMPLE = 3;
const WRAPPED_RING_SAMPLES = 4;
const MARK_TRANSITION = 120;
const MARK_LIFT = -2;

export function markReach(selector, reach) {
  const mark = document.querySelector(selector);
  mark.scrollIntoView({ block: 'center', behavior: 'instant' });
  const { left, top, width, height } = mark.getBoundingClientRect();
  const x = left + width / 2;
  return { height, edges: [-reach, reach].map(offset =>
    Boolean(mark.contains(document.elementFromPoint(x, top + height / 2 + offset)))) };
}

export function soupControlCases({ tab, page, visit, viewport }) {
  return [
    { name: 'SM.02 D02 a long title wraps inside its plate', async run() {
      for (const address of [LONG_TITLE, 'storage/amazon-s3/index.html']) {
        await visit(address);
        const measured = await page.read(() => {
          const plate = document.querySelector('.svc-head .plate');
          const bounds = plate.getBoundingClientRect();
          const range = document.createRange();
          const heading = plate.querySelector('h1');
          range.selectNodeContents(heading.querySelector('[aria-hidden="true"]') ?? heading);
          const lines = [...range.getClientRects()].filter(rect => rect.width && rect.height);
          return { lines: new Set(lines.map(line => line.top)).size,
            contained: lines.every(line => line.left >= bounds.left && line.right <= bounds.right) };
        });
        assert.ok(measured.contained && measured.lines > 0, address);
        if (address === LONG_TITLE && viewport === 'phone') assert.ok(measured.lines >= 2);
      }
    } },
    { name: 'SM.03 D05 each keyboard-focused source line has its own complete ink ring', async run() {
      await visit(AURORA);
      await tab.key('Tab');
      const samples = await page.read((selector, upper, lower) => {
        const link = document.querySelector(selector);
        link.scrollIntoView({ block: 'center', behavior: 'instant' });
        link.focus({ preventScroll: true });
        const label = link.querySelector('.source-address');
        const fragments = [...label.getClientRects()].filter(rect => rect.width && rect.height);
        return { focused: link.matches(':focus-visible'), points: fragments.flatMap(rect => {
          const x = Math.floor(rect.left + rect.width / 2);
          return [[x, Math.ceil(rect.top) - upper], [x, Math.floor(rect.bottom) + lower]];
        }) };
      }, SOURCE, UPPER_RING_SAMPLE, LOWER_RING_SAMPLE);
      assert.ok(samples.focused);
      assert.ok(samples.points.length >= (viewport === 'phone' ? WRAPPED_RING_SAMPLES : 2));
      const pixels = await page.read(async (png, points) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + png;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        return points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]);
      }, (await tab.frame()).toString('base64'), samples.points);
      assert.deepEqual(pixels, samples.points.map(() => INK_PIXEL), 'ink closes the top and bottom of each text line');
    } },
    { name: 'FN.04 SM.03 D06 Ask AI keeps its 44 px button face in every kind', async run() {
      await visit(AURORA);
      const sizes = await page.read(selector => [...document.querySelectorAll(selector)].map(link => {
        const { width, height } = link.getBoundingClientRect();
        const style = getComputedStyle(link);
        const contents = [...link.children].reduce((total, child) => total + child.getBoundingClientRect().width, 0);
        const inset = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) +
          parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
        return { kind: link.closest('.panel').dataset.kind, extra: width - contents - inset - parseFloat(style.columnGap), height };
      }), ASK_AI);
      assert.deepEqual(sizes.map(mark => [Math.round(mark.extra), mark.height]), sizes.map(() => [0, BUTTON_HEIGHT]));
      assert.deepEqual([...new Set(sizes.map(mark => mark.kind))], ['rules', 'parts', 'choose', 'cost']);
    } },
    { name: 'SM.03 D09 the footer About button has the Soup ink rim and block', async run() {
      for (const address of [STORAGE, AURORA, 'terms/index.html']) {
        await visit(address);
        const paint = await page.read(() => {
          const button = document.querySelector('.ft-about');
          const face = getComputedStyle(button.querySelector('.pr-face'));
          return { block: getComputedStyle(button, '::before').backgroundColor, rim: face.boxShadow, ground: face.backgroundColor };
        });
        assert.equal(paint.block, INK, address);
        assert.match(paint.rim, /^rgb\(16, 19, 28\) 0px 0px 0px 3px inset$/, address);
        assert.equal(paint.ground, 'rgb(255, 255, 255)', address);
      }
    } },
    { name: 'SM.03 D10 the empty search field paints a 44 px face above a 4 px ink block', async run() {
      await visit(STORAGE);
      if (viewport === 'phone') await page.pointer('#search-open');
      const field = await page.read(selector => {
        document.querySelector('#find').blur();
        const element = document.querySelector(selector);
        return { height: element.getBoundingClientRect().height, shadow: getComputedStyle(element).boxShadow,
          rim: getComputedStyle(element, '::before').borderTopWidth };
      }, FIELD);
      assert.deepEqual(field, { height: BUTTON_HEIGHT, shadow: INK + ' 0px 4px 0px 0px', rim: '3px' });
    } },
    { name: 'SM.03 D13 a fine pointer lifts Ask AI over 120 ms and touch has no hover lift', async run() {
      await visit(AURORA);
      await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
      const point = await page.read(selector => {
        const mark = document.querySelector(selector);
        mark.scrollIntoView({ block: 'center', behavior: 'instant' });
        const { left, top, width, height } = mark.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      }, ASK_AI);
      if (viewport === 'phone') {
        assert.equal(await page.read(() => matchMedia('(hover: hover) and (pointer: fine)').matches), false);
        assert.equal(await page.read(selector => getComputedStyle(document.querySelector(selector)).transform, ASK_AI), 'none');
        return;
      }
      await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
      const motion = await page.read(async (selector, endpoint) => {
        const mark = document.querySelector(selector);
        const transform = () => new DOMMatrix(getComputedStyle(mark).transform).m42;
        const transitions = mark.getAnimations();
        const lift = transitions.find(animation => animation.transitionProperty === 'transform');
        if (!lift) return { hovered: mark.matches(':hover'), duration: null, end: transform() };
        const duration = lift.effect.getTiming().duration;
        const samples = [];
        while (lift.playState !== 'finished') {
          samples.push(transform());
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        return { hovered: mark.matches(':hover'), duration, end: transform(), intermediate: samples.some(y => y < 0 && y > endpoint) };
      }, ASK_AI, MARK_LIFT);
      assert.deepEqual(motion, { hovered: true, duration: MARK_TRANSITION, end: MARK_LIFT, intermediate: true });
    } },
    { name: 'SM.05 D07 Ask AI reaches the edges of a 44 px target', async run() {
      await visit(AURORA);
      assert.deepEqual(await page.read(markReach, ASK_AI, MARK_REACH), { height: BUTTON_HEIGHT, edges: [true, true] }, ASK_AI);
      if (viewport !== 'phone') return;
      const point = await page.read((selector, reach) => {
        const mark = document.querySelector(selector);
        mark.addEventListener('click', event => {
          event.preventDefault();
          mark.dataset.tapped = 'true';
        }, { once: true });
        const { left, top, width, height } = mark.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 - reach };
      }, ASK_AI, MARK_REACH);
      await tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.until(selector => document.querySelector(selector).dataset.tapped === 'true', 'The edge tap did not activate ' + ASK_AI, ASK_AI);
    } },
    { name: 'F6 D07 the Terms mark reaches both clear edges and yields to the term button', async run() {
      await visit('terms/index.html#term-longest-prefix-match');
      const neighbour = await page.read((reach, inset) => {
        const term = document.querySelector('#term-longest-prefix-match');
        const button = term.querySelector('.row-btn');
        const mark = term.querySelector('.row-name .section-source');
        button.scrollIntoView({ block: 'center', behavior: 'instant' });
        const buttonBox = button.getBoundingClientRect();
        const { left, top, width, height } = mark.getBoundingClientRect();
        const x = left + width / 2;
        const y = top + height / 2;
        const hit = (x, y) => {
          const node = document.elementFromPoint(x, y);
          if (mark.contains(node)) return 'mark';
          if (button.contains(node)) return 'button';
          return null;
        };
        const buttonX = x >= buttonBox.left && x < buttonBox.right ? x : buttonBox.left + buttonBox.width / 2;
        return { height, hits: [-reach, 0, reach].map(offset => hit(x, y + offset)),
          buttonEdge: hit(buttonX, buttonBox.bottom - inset) };
      }, MARK_REACH, TERM_BUTTON_SAMPLE);
      assert.deepEqual(neighbour, { height: MARK_HEIGHT,
        hits: [viewport === 'phone' ? 'button' : 'mark', 'mark', 'mark'], buttonEdge: 'button' });
    } },
    { name: 'SM.05 D12 Ask AI links have the 3 px black keyboard ring', async run() {
      await visit(AURORA);
      await tab.key('Tab');
      const rings = await page.read(selector => [...document.querySelectorAll(selector)].map(mark => {
        mark.focus();
        const style = getComputedStyle(mark);
        return [mark.matches(':focus-visible'), style.outlineColor, style.outlineStyle, parseFloat(style.outlineWidth), parseFloat(style.outlineOffset)];
      }), ASK_AI);
      assert.ok(rings.length > 0);
      assert.deepEqual(rings, rings.map(() => [true, BLACK, 'solid', FOCUS_WIDTH, FOCUS_OFFSET]));
    } },
  ];
}
