// The budget counts shared resources once per page, with transitive styles and fonts excluded by type.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const reason = 'Sunset keeps service icons available as the page scrolls.';
const budgets = { default: 512000, sites: { cloudsunset: { bytes: 946000, reason } } };

describe('weight check', () => {
  after(removeTrees);
  for (const site of ['cloudballoon', 'cloudsunset']) {
    it(`weighs each declared loader part on disk independently of its page and siblings for ${site}`, () => {
      const app = 'src/' + site;
      const dist = 'src/apps/' + site + '/dist';
      const storage = dist + '/parts/storage.js';
      const files = {
        'scripts/check/weight/sites.json': [site],
        'scripts/check/weight/budgets.json': budgets,
        [app + '/build.json']: { parts: { out: 'parts', files: [{ name: 'storage' }, { name: 'compute' }] } },
        [dist + '/index.html']: 'x'.repeat(budgets.sites[site]?.bytes ?? budgets.default),
        [dist + '/parts/compute.js']: 'x'.repeat(budgets.default),
      };
      for (const size of [budgets.default, budgets.default + 1, null]) {
        const plant = size === null ? files : { ...files, [storage]: 'x'.repeat(size) };
        const run = runCheck('weight', makeTree(plant));
        const findings = size === budgets.default ? 0 : 1;
        assert.equal(run.code, findings, run.stderr || run.lines.join('\n'));
        assert.equal(run.last, `weight: 1 built pages read, 1 held pages read, ${size === null ? 1 : 2} held loader parts read, ${findings ? '1 finding' : '0 findings'}`);
        if (size === null) assert.ok(run.lines.includes('weight: missing loader part ' + storage));
        if (size === budgets.default + 1) {
          assert.ok(run.lines.some(line => line.includes(storage) && line.includes(`over the budget of ${budgets.default}`)));
        }
      }
    });
  }
  it('finds an overweight held page, reports another, and accepts the exact limit', () => {
    const html = '<link rel="stylesheet" href="a.css"><img src="x.svg">';
    const css = '@import "b.css"; @font-face{src:url(type.woff2)}';
    const nested = 'a{background:url(x.svg)}';
    const files = {
      'scripts/check/weight/sites.json': ['cloudsoup'],
      'scripts/check/weight/budgets.json': budgets,
      'src/apps/cloudsoup/dist/index.html': html, 'src/apps/cloudsoup/dist/a.css': css, 'src/apps/cloudsoup/dist/b.css': nested,
      'src/apps/cloudsoup/dist/type.woff2': 'x'.repeat(512001),
      'src/apps/forest/dist/index.html': 'x'.repeat(512001),
    };
    const room = 512000 - html.length - css.length - nested.length;
    for (const [extra, expected] of [[1, 1], [0, 0]]) {
      const run = runCheck('weight', makeTree({ ...files, 'src/apps/cloudsoup/dist/x.svg': 'x'.repeat(room + extra) }));
      assert.equal(run.code, expected, run.stderr);
      if (extra) assert.ok(run.lines.some(line => line.includes('512001 bytes without the fonts, over the budget of 512000')));
      assert.ok(run.lines.some(line => line.includes('forest') && line.includes('512001')));
    }
  });

  it('accepts Sunset at its limit and prints the budget reason when it exceeds the limit by one byte', () => {
    for (const [bytes, findings] of [[946000, 0], [946001, 1]]) {
      const root = makeTree({
        'scripts/check/weight/sites.json': ['cloudsunset'],
        'scripts/check/weight/budgets.json': budgets,
        'src/apps/cloudsunset/dist/index.html': 'x'.repeat(bytes),
      });
      const run = runCheck('weight', root);
      assert.equal(run.code, findings, run.lines.join('\n'));
      assert.equal(run.last, `weight: 1 built pages read, 1 held pages read, 0 held loader parts read, ${findings} ${findings ? 'finding' : 'findings'}`);
      if (findings) assert.ok(run.lines.some(line => line.includes('946001 bytes without the fonts, over the budget of 946000') && line.includes(reason)));
    }
  });

  it('excludes a deferred image from first-load bytes and counts it when loaded eagerly', () => {
    for (const [loading, findings] of [['lazy', 0], ['eager', 1]]) {
      const html = `<img src="picture.svg" loading="${loading}">`;
      const run = runCheck('weight', makeTree({
        'scripts/check/weight/sites.json': ['cloudsoup'],
        'scripts/check/weight/budgets.json': budgets,
        'src/apps/cloudsoup/dist/index.html': html,
        'src/apps/cloudsoup/dist/picture.svg': 'x'.repeat(budgets.default),
      }));
      assert.equal(run.code, findings, run.lines.join('\n'));
      assert.match(run.last, new RegExp(findings ? '1 finding$' : '0 findings$'));
    }
  });

  const BALLOON = 'cloudballoon';
  const BALLOON_APP = 'src/apps/' + BALLOON;
  const BALLOON_PAGE = BALLOON_APP + '/dist/index.html';
  const AT_PAGE_LIMIT = 'x'.repeat(budgets.default);
  const BALLOON_FILES = {
    'scripts/check/weight/sites.json': [BALLOON],
    'scripts/check/weight/budgets.json': budgets,
    ['src/cloudballoon/build.json']: { parts: { out: 'parts', files: [{ name: 'storage' }, { name: 'compute' }] } },
    [BALLOON_APP + '/dist/parts/storage.js']: AT_PAGE_LIMIT,
    [BALLOON_APP + '/dist/parts/compute.js']: AT_PAGE_LIMIT,
  };

  it('N166 charges an extra eager byte to the page and keeps both deferred parts in scope', () => {
    const weigh = html => runCheck('weight', makeTree({ ...BALLOON_FILES, [BALLOON_PAGE]: html }));
    const lawful = weigh(AT_PAGE_LIMIT);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.equal(lawful.last, 'weight: 1 built pages read, 1 held pages read, 2 held loader parts read, 0 findings');

    const planted = weigh(AT_PAGE_LIMIT + ' ');
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines, [
      `weight: cloudballoon: 1 pages, largest 512001 bytes, ${BALLOON_PAGE}`,
      `weight: ${BALLOON_PAGE}: its first load is 512001 bytes without the fonts, over the budget of 512000`,
      'weight: 1 built pages read, 1 held pages read, 2 held loader parts read, 1 finding',
    ]);
  });

  for (const part of ['storage', 'compute']) {
    it(`N166 weighs the ${part} loader part at its own byte limit`, () => {
      const path = `${BALLOON_APP}/dist/parts/${part}.js`;
      const weigh = content => runCheck('weight', makeTree({ ...BALLOON_FILES, [BALLOON_PAGE]: AT_PAGE_LIMIT, [path]: content }));
      const planted = weigh(AT_PAGE_LIMIT + ' ');
      assert.equal(planted.code, 1, planted.stderr || planted.lines.join('\n'));
      assert.deepEqual(planted.lines, [
        `weight: cloudballoon: 1 pages, largest 512000 bytes, ${BALLOON_PAGE}`,
        `weight: ${path}: 512001 bytes, over the budget of 512000 a part`,
        'weight: 1 built pages read, 1 held pages read, 2 held loader parts read, 1 finding',
      ]);
      const lawful = weigh(AT_PAGE_LIMIT);
      assert.equal(lawful.code, 0, lawful.stderr);
      assert.equal(lawful.last, 'weight: 1 built pages read, 1 held pages read, 2 held loader parts read, 0 findings');
    });
  }

  it('reports an empty held-site register even when a built page exists', () => {
    const root = makeTree({
      'scripts/check/weight/sites.json': [],
      'scripts/check/weight/budgets.json': budgets,
      'src/apps/cloudsoup/dist/index.html': 'Small',
    });
    const result = runCheck('weight', root);
    assert.equal(result.code, 1, result.stderr);
    assert.ok(result.lines.includes('weight: sites.json must list at least one held site'));
    assert.equal(result.last, 'weight: 1 built pages read, 0 held pages read, 0 held loader parts read, 1 finding');
  });

  it('reports the largest page and the selected product’s first-load allowance', () => {
    const app = 'src/apps/cloudsunset/dist/';
    const root = makeTree({
      'scripts/check/weight/sites.json': ['cloudsunset'],
      'scripts/check/weight/budgets.json': budgets,
      [app + 'a.html']: 'Small',
      [app + 'b.html']: 'Longest page',
      [app + 'c.html']: 'Shorter',
    });
    const result = runCheck('weight', root);
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.lines, [
      `weight: cloudsunset: 3 pages, largest 12 bytes, ${app}b.html`,
      `weight: cloudsunset: first-load budget 946000 bytes. ${reason}`,
      'weight: 3 built pages read, 3 held pages read, 0 held loader parts read, 0 findings',
    ]);
  });

  const withoutSunset = () => makeTree({
    'scripts/check/weight/sites.json': ['cloudsoup', 'cloudsunset'],
    'scripts/check/weight/budgets.json': budgets,
    'src/apps/cloudsoup/dist/index.html': 'Small',
  });
  for (const [scopeName, scope] of [['the full scope', []], ['the matching scope', ['cloudsunset']]]) {
    it(`names a missing held product in ${scopeName}`, () => {
      const result = runCheck('weight', withoutSunset(), scope);
      assert.equal(result.code, 1, result.stderr);
      assert.ok(result.lines.includes('weight: cloudsunset: held site is missing'));
    });
  }

  it('refuses a malformed held list in full and focused runs before filtering', () => {
    for (const [listed, message] of [
      [['cloudsoup', 'cloudsoup'], 'cloudsoup: held site is listed twice'],
      [['cloudsoup', 'cloudsunset'], 'cloudsunset: held site is missing'],
    ]) {
      const root = makeTree({
        'scripts/check/weight/sites.json': listed,
        'scripts/check/weight/budgets.json': budgets,
        'src/apps/cloudsoup/dist/index.html': 'Small',
        'src/apps/cloudforest/dist/index.html': 'Small',
      });
      for (const scope of [[], ['cloudforest']]) {
        const result = runCheck('weight', root, scope);
        assert.equal(result.code, 1, result.lines.join('\n'));
        assert.ok(result.lines.includes('weight: ' + message));
      }
    }
  });
});
