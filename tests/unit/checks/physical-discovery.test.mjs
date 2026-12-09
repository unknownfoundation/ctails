// New physical source files enter their existing checks and build readers without a forwarding entry.
import { after, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { wordsOf } from '../../../scripts/build/words.mjs';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

after(removeTrees);

const SITE = 'cloudsunset';
const legacy = `src/apps/${SITE}`;
const physical = `src/${SITE}`;

it('domains finds a cross-site source reference in a new physical view', () => {
  const path = `${physical}/views/register/source-crossing.mjs`;
  const root = makeTree({
    [`${legacy}/features/register.js`]: 'const route = "index.html";',
    [`${legacy}/dist/${SITE}/index.html`]: '<main></main>',
    'src/apps/cloudsoup/build.mjs': 'export const site = "cloudsoup";',
    [path]: 'const source = "src/cloudsoup/reference/card.mjs";',
  });
  const result = runCheck('domains', root, [SITE]);
  assert.deepEqual(result.lines, [
    `domains: ${path}:1: reaches cloudsoup`,
    `domains: 2 files read, 1 built pages read, 1 finding in ${SITE}`,
  ]);
  assert.equal(result.code, 1, result.stderr);
});

it('assets finds an unlisted drawing in the physical asset folder', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
  const registry = `${legacy}/assets/assets.json`;
  const root = makeTree({
    [registry]: { licence: 'CC BY-SA 4.0', files: { 'mark.svg': { is: 'A mark', usedBy: [] } } },
    [`${legacy}/assets/mark.svg`]: svg,
    [`${legacy}/features/register.js`]: 'const mark = "mark.svg";',
    [`${physical}/assets/drawings/uncited-shelf.svg`]: svg,
  });
  const result = runCheck('assets', root, [SITE]);
  assert.deepEqual(result.lines, [
    `assets: ${registry}: drawings/uncited-shelf.svg is not listed`,
    `assets: 1 registry rows read, 2 asset files read, 1 finding in ${SITE}`,
  ]);
  assert.equal(result.code, 1, result.stderr);
});

it('magic finds an unnamed number in a new physical manager', () => {
  const path = `${physical}/managers/register/turn-count.js`;
  const root = makeTree({
    [`${legacy}/features/register.js`]: 'const TURN_COUNT = 713;',
    [path]: 'const count = turns + 713;',
  });
  const result = runCheck('magic', root, [SITE]);
  assert.deepEqual(result.lines, [
    `magic: ${path}:1: number 713`,
    `magic: 2 stylesheets and scripts read, 1 finding in ${SITE}`,
  ]);
  assert.equal(result.code, 1, result.stderr);
});

it('the build word reader rejects a malformed locale in the physical locale folder', () => {
  const root = makeTree({
    [`${legacy}/locales/register.json`]: { title: 'Register' },
    [`${physical}/locales/discovery.json`]: '{ "discovery": broken }',
  });
  assert.throws(() => wordsOf(join(root, legacy, 'locales'), root), {
    name: 'SyntaxError', message: /broken/,
  });
});
