// Unit tests of the keyboard check (scripts/check/keyboard.mjs), on made trees. Claims, from its header:
//   2. A tree with no key map and no script part ends red with the reason for each unit.
//   3. A part that listens to a key itself is a finding naming the manager.
//   4. A site whose map holds a key and whose build.json lists no manager is a finding.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

const MANAGER = 'src/family/features/keyboard.js';
const BUILD = { scripts: { parts: ['src/apps/soup/features/core.js', MANAGER] } };
const tree = (changes = {}) => makeTree({
  'src/apps/soup/build.json': BUILD,
  'src/family/consts/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
  [MANAGER]: '// The family listener\n',
  'src/apps/soup/consts/keyboard.json': { keys: [] },
  'src/apps/soup/features/core.js': '// core\nconst run = () => 1;\n',
  ...changes,
});

describe('keyboard check', () => {
  after(removeTrees);

  const handler = "onKey('find', () => 1);\n";
  const check = core => runCheck('all', tree({
    'src/apps/soup/consts/keyboard.json': { keys: [{ keys: ['f'], action: 'find' }] },
    'src/apps/soup/features/unbundled.js': handler,
    'src/apps/soup/features/core.js': core,
  }), ['--check=keyboard']);

  it('N144 requires the action handler in a listed bundle part even when a source outside the bundle has it', () => {
    const planted = check('// The handler is outside the bundle.\n');
    assert.equal(planted.code, 1);
    assert.deepEqual(planted.lines.filter(line => line.startsWith('keyboard: src/')), [
      'keyboard: src/apps/soup: the map\'s action "find" is said by no part (onKey)',
    ]);
    assert.ok(planted.lines.includes('keyboard: 1 key maps read, 2 script parts read, 1 finding'));
  });

  it('N144 accepts the action handler in a listed bundle part', () => {
    const lawful = check(handler);
    assert.equal(lawful.code, 0, lawful.lines.join('\n'));
    assert.ok(lawful.lines.includes('keyboard: 1 key maps read, 2 script parts read, 0 findings'));
  });

  it('ends green where a product with no keys of its own still reads the family map, naming the maps and parts read', () => {
    const result = runCheck('keyboard', tree());
    assert.equal(result.code, 0);
    assert.equal(result.last, 'keyboard: 1 key maps read, 2 script parts read, 0 findings');
  });

  it('ends red, naming a reason for each unit, on a tree with no key map and no part', () => {
    const result = runCheck('keyboard', makeTree());
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('keyboard: read no key maps: no site holds consts/keyboard.json'));
    assert.ok(result.lines.includes('keyboard: read no script parts: no site lists a script part'));
  });

  it('finds a part that listens to a key itself', () => {
    const result = runCheck('keyboard', tree({ 'src/apps/soup/features/core.js': "// core\ndocument.addEventListener('keydown', () => 1);\n" }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes(`keyboard: src/apps/soup/features/core.js: listens to keydown itself; a key goes through the site's map and ${MANAGER}`));
  });

  it('finds a key whose page the site\'s registry does not describe, and takes a key of no page as one of every page', () => {
    const build = { scripts: { parts: ['src/apps/soup/features/core.js', MANAGER] } };
    const core = "// core\nonKey('find', () => 1);\n";
    const made = (page) => tree({
      'src/apps/soup/build.json': build, 'src/apps/soup/features/core.js': core, [MANAGER]: '// the manager\n',
      'src/apps/soup/pages.json': { pages: { 'soup/index.html': { name: 'Soup' } }, states: [] },
      'src/apps/soup/consts/keyboard.json': { keys: [{ keys: ['f'], action: 'find', ...(page ? { page } : {}) }], browser: [] },
    });
    const stray = runCheck('keyboard', made('soup/nowhere.html'));
    assert.ok(stray.lines.includes('keyboard: src/apps/soup: the key of "find" names the page soup/nowhere.html, which pages.json does not describe'), stray.lines.join('\n'));
    assert.equal(runCheck('keyboard', made(null)).code, 0);
    assert.equal(runCheck('keyboard', made('soup/index.html')).code, 0);
  });

  it('finds a map that holds a key where build.json lists no manager', () => {
    const result = runCheck('keyboard', tree({ 'src/apps/soup/build.json': { scripts: { parts: ['src/apps/soup/features/core.js'] } } }));
    assert.ok(result.lines.includes(`keyboard: src/apps/soup: build.json lists no ${MANAGER}`));
  });
});

describe('Family key reservations', () => {
  after(removeTrees);

  it('FR.27 rejects a planted product action on a family key', () => {
    const result = runCheck('keyboard', tree({
      'src/family/consts/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
      'src/apps/soup/consts/keyboard.json': { keys: [{ keys: ['Escape'], action: 'find' }] },
    }));
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /Escape.*family.*closeTopLayer/i);
  });
});

it('refuses a missing core even when the keyboard dispatcher is first', () => {
  const handler = 'src/apps/soup/features/other.js';
  for (const [map, source] of [
    [{ keys: [{ keys: ['f'], action: 'find' }], browser: [] }, "onKey('find', () => 1);"],
    [{ keys: [], browser: [{ keys: ['Tab'] }] }, ''],
  ]) for (const parts of [[MANAGER, handler], [handler, MANAGER]]) {
    const result = runCheck('keyboard', tree({
      'src/apps/soup/build.json': { scripts: { parts } },
      'src/apps/soup/consts/keyboard.json': map,
      [handler]: source,
    }));
    assert.equal(result.code, 1, result.lines.join('\n'));
    assert.ok(result.lines.includes('keyboard: src/apps/soup: build.json lists no src/apps/soup/features/core.js'));
  }
});

it('permits a first-position dispatcher without a core for any app with an empty key map', () => {
  for (const site of ['system', 'specimen']) {
    const root = makeTree({
      ['src/apps/' + site + '/build.json']: { scripts: { parts: [MANAGER] } },
      ['src/apps/' + site + '/consts/keyboard.json']: { keys: [], browser: [] },
      'src/family/consts/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
      [MANAGER]: '',
    });
    const lawful = runCheck('keyboard', root);
    assert.equal(lawful.code, 0, lawful.lines.join('\n'));
    assert.equal(lawful.last, 'keyboard: 1 key maps read, 1 script parts read, 0 findings');
  }
});
