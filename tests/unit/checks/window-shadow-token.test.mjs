// The palette is the authority for all four window shadow colours.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PUBLIC_PRODUCTS } from '../../../scripts/build/places.mjs';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const PALETTES = 'src/family/tokens/palettes.tokens.json';
const SHADOW = { name: '--shadow', '$value': '#112233', '$type': 'color' };
const DISPATCHER = fileURLToPath(new URL('../../../scripts/check/all.mjs', import.meta.url));
const CHECKER = new URL('../../../scripts/check/window-shadow-token.mjs', import.meta.url);

function run(tokensFor) {
  const items = PUBLIC_PRODUCTS.map(product => ({
    selector: `[data-product="${product}"]`,
    tokens: tokensFor(product),
  }));
  return runCheck('window-shadow-token', makeTree({ [PALETTES]: { items } }));
}

describe('window shadow token', () => {
  after(removeTrees);

  it('requires one colour token in each public product palette', () => {
    const result = run(product => product === 'cloudforest' ? [] : [SHADOW]);
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.some(line => line.includes('cloudforest') && line.includes('--shadow')));
  });

  it('reports a repeated token or a value without its colour type', () => {
    const result = run(product => product === 'cloudforest' ? [SHADOW, SHADOW] :
      product === 'cloudsoup' ? [{ ...SHADOW, '$type': 'dimension' }] : [SHADOW]);
    assert.equal(result.code, 1, result.stderr);
    assert.match(result.last, /2 findings$/);
  });

  it('accepts a shadow colour in all four palettes', () => {
    const result = run(() => [SHADOW]);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.last, /4 product palettes read, 0 findings$/);
  });

  it('allows token-file comments between palette blocks and within their token rows', () => {
    const soup = '[data-product="cloudsoup"]';
    const items = [
      { $comment: 'Cloud Soup palettes' },
      { selector: soup, tokens: [{ $comment: 'Base colour' }, SHADOW] },
      { selector: soup, tokens: [{ $comment: 'Night colours' }, { name: '--ground', $value: '#000000', $type: 'color' }] },
    ];
    const result = runCheck('window-shadow-token', makeTree({ [PALETTES]: { items } }), ['cloudsoup']);
    assert.equal(result.code, 0, result.stderr || result.lines.join('\n'));
    assert.deepEqual(result.lines, ['window-shadow-token: 1 product palettes read, 0 findings in cloudsoup']);
  });

  it('returns the requested shadow colour map to the address runner', () => {
    const checker = new URL('../../../scripts/check/window-shadow-token.mjs', import.meta.url).href;
    const root = makeTree({
      [PALETTES]: { items: [
        { selector: '[data-product="cloudsoup"]', tokens: [SHADOW] },
        { selector: '[data-product="cloudforest"]', tokens: [{ ...SHADOW, '$value': '#334455' }] },
      ] },
      'inspect.mjs': `import { readWindowShadowTokens } from ${JSON.stringify(checker)};
        const result = readWindowShadowTokens(process.cwd(), ['cloudforest', 'cloudsoup']);
        console.log(JSON.stringify({ ...result, colors: [...result.colors] }));`,
    });
    const run = spawnSync(process.execPath, ['inspect.mjs'], { cwd: root, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout.trim(), JSON.stringify({
      colors: [['cloudforest', '#334455'], ['cloudsoup', '#112233']], findings: [], palettes: 2,
    }));
  });

  it('reports missing palette input', () => {
    const result = runCheck('window-shadow-token', makeTree());
    assert.equal(result.code, 1, result.stderr);
    assert.match(result.last, /0 product palettes read, 1 finding$/);
  });

  for (const [name, items, count, problem] of [
    ['palette row', [null], 0, 'items[0] must name a palette selector'],
    ['token row', [{ selector: '[data-product="cloudsoup"]', tokens: [null, SHADOW] }], 1,
      'items[0].tokens[0] must name a token'],
  ]) {
    it(`reports a malformed ${name} at its position`, () => {
      const result = runCheck('window-shadow-token', makeTree({ [PALETTES]: { items } }), ['cloudsoup']);
      assert.equal(result.code, 1, result.stderr);
      assert.deepEqual(result.lines, [
        `window-shadow-token: ${PALETTES}: ${problem}`,
        `window-shadow-token: ${count} product palettes read, 1 finding in cloudsoup`,
      ]);
    });
  }

  it('requires a nonempty colour value', () => {
    const result = run(() => [{ ...SHADOW, '$value': ' ' }]);
    assert.equal(result.code, 1, result.stderr);
    assert.equal(result.last, 'window-shadow-token: 4 product palettes read, 4 findings');
  });

  it('refuses a System scope missing from the tree', () => {
    const root = makeTree({ [PALETTES]: { items: [] } });
    const missing = runCheck('window-shadow-token', root, ['system']);
    assert.equal(missing.code, 1, missing.stderr);
    assert.deepEqual(missing.lines, [
      'window-shadow-token: read no product palettes: unknown public product',
      'window-shadow-token: 0 product palettes read, 1 finding in system',
    ]);
  });

  it('N167 names the wrong-typed palette while accepting its neighbour', () => {
    const result = run(product => product === 'cloudsoup' ? [{ ...SHADOW, '$type': 'dimension' }] : [SHADOW]);
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      `window-shadow-token: ${PALETTES}: [data-product="cloudsoup"] needs one --shadow colour token`,
      'window-shadow-token: 4 product palettes read, 1 finding',
    ]);
    const lawful = run(() => [SHADOW]);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.equal(lawful.last, 'window-shadow-token: 4 product palettes read, 0 findings');
  });

  it('SI.02 passes the dispatcher for System without requiring or reading a product palette', () => {
    const lib = new URL('./lib.mjs', CHECKER).href;
    const palettes = JSON.stringify({ items: [{ selector: '[data-product="cloudsoup"]', tokens: [SHADOW] }] });
    const root = makeTree({
      'src/apps/system/.keep': '', 'src/apps/cloudsoup/.keep': '',
      [PALETTES]: palettes,
      'observe-palette.mjs': `import { registerHooks } from 'node:module';
        const observer = ${JSON.stringify(`export * from ${JSON.stringify(lib)};
          import { read as readSource, ROOT } from ${JSON.stringify(lib)};
          import { appendFileSync } from 'node:fs';
          import { join } from 'node:path';
          export function read(file) {
            if (file === join(ROOT, ${JSON.stringify(PALETTES)})) appendFileSync(join(ROOT, 'palette-reads'), 'palette\\n');
            return readSource(file);
          }`)};
        registerHooks({ resolve(specifier, context, next) {
          if (context.parentURL === ${JSON.stringify(CHECKER.href)} && specifier === './lib.mjs') {
            return { url: 'data:text/javascript,' + encodeURIComponent(observer), shortCircuit: true };
          }
          return next(specifier, context);
        }});`,
    });
    const observe = site => spawnSync(process.execPath, [DISPATCHER, site, '--check=window-shadow-token', '--root=' + root], {
      encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '--import=' + pathToFileURL(join(root, 'observe-palette.mjs')).href },
    });
    const marker = join(root, 'palette-reads');
    unlinkSync(join(root, PALETTES));
    const run = observe('system');
    assert.equal(run.status, 0, run.stderr + run.stdout);
    assert.match(run.stdout, /1 site without a product palette, 0 product palettes read, 0 findings in system/);
    assert.match(run.stdout, /all: 1 checks run, 0 failed\n$/);
    assert.equal(existsSync(marker), false, 'System attempted to read the palette');

    writeFileSync(join(root, PALETTES), palettes);
    const publicScope = observe('cloudsoup');
    assert.equal(publicScope.status, 0, publicScope.stderr + publicScope.stdout);
    assert.equal(readFileSync(marker, 'utf8'), 'palette\n');
  });

  it('SI.02 fails when an applicable public scope reads no palettes', () => {
    const result = runCheck('window-shadow-token', makeTree({
      'src/apps/cloudsoup/.keep': '',
      [PALETTES]: { items: [{ selector: '[data-product="cloudforest"]', tokens: [SHADOW] }] },
    }), ['cloudsoup']);
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      `window-shadow-token: ${PALETTES}: [data-product="cloudsoup"] needs one --shadow colour token`,
      'window-shadow-token: 0 product palettes read, 1 finding in cloudsoup',
    ]);
  });
});
