// The owner's action positions apply to the content columns of the built windows.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { browser } from '../lib/browser.mjs';
import { PORT, VIEWS, builtAddress } from './built-address.mjs';
import { assertActionPositions, readActionPositions } from '../lib/action-positions.mjs';

const NARROW_PHONE = { ...VIEWS[0], width: 320 };
// A measured rule may differ from its content box by a rounded pixel of layout.
const RENDERING_TOLERANCE = 1;
const FOREST_LEAVE = ['cloudforest', '?state=abandon', '#leave:modal', ['Keep playing', 'Restart game', 'Leave']];

export const ACTION_WINDOWS = [
  ['cloudballoon', '?state=setup', '#d-set:modal', ['Back', 'Start']],
  ['cloudballoon', '?state=setup&load=failed', '#d-set:modal', ['Back', 'Try again']],
  ['cloudballoon', '?state=end', '.end-ordinary', ['Retry missed', 'Start new']],
  ['cloudballoon', '?state=summit', '.end-summit', ['Other quizzes', 'Start new']],
  ['cloudballoon', '?state=question&dialog=leave', '#d-leave:modal', ['Keep answering', 'Leave quiz']],
  ['cloudballoon', '?state=question&dialog=away', '#d-away:modal', ['Resume quiz']],
  ['cloudballoon', '?state=home&dialog=about', '#d-about:modal', ['Close']],
  FOREST_LEAVE,
  ['cloudforest', '?state=picked', '#question-window[open]', ['Confirm']],
  ['cloudforest', '?game=flash&state=shown', '#question-window[open]', ['Missed', 'Right']],
  ['cloudforest', '?step=2', '#set:modal', ['Back', 'Next']],
  ['cloudforest', '?rules=collect', '#rules:modal', ['Close']],
  ['cloudforest', '?dialog=about', '#about:modal', ['Close']],
  ['cloudsoup', 'storage/index.html?dialog=about', '#about:modal', ['Close']],
  ['cloudsunset', '?dialog=about', '#about:modal', ['Close']],
];
let tab;
before(async () => { tab = await browser(PORT, { settled: true, steady: true }); });
after(async () => { await tab?.close(); });

describe('RF.12 window actions', () => {
  for (const windowCase of ACTION_WINDOWS) for (const view of windowCase === FOREST_LEAVE ? [NARROW_PHONE, ...VIEWS] : VIEWS) {
    const [site, state, container, labels] = windowCase;
    it(`${site} ${state} places its fitted actions at the content edges at ${view.width}`, async () => {
      await tab.load(builtAddress(site, state), view);
      const geometry = await tab.js(`(${readActionPositions})(${JSON.stringify(container)})`);
      assertActionPositions(geometry, site + ' ' + state, labels);
    });
  }
});

const themes = ['light', 'dark'];
const frames = process.env.WINDOW_FRAMES;
const windowsWithRules = ACTION_WINDOWS.filter(([site, state]) =>
  state.includes('state=summit') || state.includes('state=shown') || ['cloudsoup', 'cloudsunset'].includes(site));

function ruleWidth(container) {
  const panel = document.querySelector(container);
  const row = panel.querySelector('.family-sheet-actions');
  const foot = row.closest('.family-sheet-foot') ?? row;
  const panelStyle = getComputedStyle(panel);
  const content = panel.clientWidth - parseFloat(panelStyle.paddingLeft) - parseFloat(panelStyle.paddingRight);
  const style = getComputedStyle(foot);
  return { delta: foot.getBoundingClientRect().width - content, line: parseFloat(style.borderTopWidth),
    colour: style.borderTopColor, background: getComputedStyle(row).backgroundColor };
}

describe('FN.05 window footer rules', () => {
  for (const [site, state, container, labels] of windowsWithRules) for (const view of VIEWS) for (const theme of themes) {
    it(`${site} ${state} rules span the content at ${view.width} in ${theme}`, async () => {
      await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
      await tab.load(builtAddress(site, state), view);
      const measured = await tab.js(`(${ruleWidth})(${JSON.stringify(container)})`);
      try {
        assert.ok(Math.abs(measured.delta) <= RENDERING_TOLERANCE && measured.line > 0 &&
          measured.colour !== 'rgba(0, 0, 0, 0)', JSON.stringify(measured));
        if (state.includes('summit')) assert.equal(measured.background, 'rgba(0, 0, 0, 0)');
        assertActionPositions(await tab.js(`(${readActionPositions})(${JSON.stringify(container)})`), site + ' ' + state, labels);
      } finally {
        if (frames) {
          await tab.js(`document.querySelector(${JSON.stringify(container)}).scrollIntoView({block:'center',behavior:'instant'})`);
          await tab.settle({ holdLoops: true });
          mkdirSync(frames, { recursive: true });
          writeFileSync(join(frames, `FN.05-${site}-${view.width}-${theme}.png`), await tab.frame());
        }
      }
    });
  }
});
