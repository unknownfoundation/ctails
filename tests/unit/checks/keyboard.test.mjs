// Unit tests of the keyboard check (scripts/check/keyboard.mjs), on made trees. Claims, from its header:
//   2. A tree with no key map and no script part ends red with the reason for each unit.
//   3. A part that listens to a key itself is a finding naming the manager.
//   4. A site whose map holds a key and whose build.json lists no manager is a finding.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

const MANAGER = 'src/shared/interaction/keyboard.mjs';
const BUILD = { scripts: { parts: ['src/soup/features/core.js', MANAGER] } };
const tree = (changes = {}) => makeTree({
  'src/soup/build.json': BUILD,
  'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
  [MANAGER]: '// The family listener\n',
  'src/soup/config/keyboard.json': { keys: [] },
  'src/soup/features/core.js': '// core\nconst run = () => 1;\n',
  ...changes,
});

describe('keyboard check', () => {
  after(removeTrees);

  const handler = "onKey('find', () => 1);\n";
  const check = core => runCheck('all', tree({
    'src/soup/config/keyboard.json': { keys: [{ keys: ['f'], action: 'find' }] },
    'src/soup/features/unbundled.js': handler,
    'src/soup/features/core.js': core,
  }), ['--check=keyboard']);

  it('N144 requires the action handler in a listed bundle part even when a source outside the bundle has it', () => {
    const planted = check('// The handler is outside the bundle.\n');
    assert.equal(planted.code, 1);
    assert.deepEqual(planted.lines.filter(line => line.startsWith('keyboard: src/')), [
      'keyboard: src/soup: the map\'s action "find" is said by no part (onKey)',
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
    const result = runCheck('keyboard', tree({ 'src/soup/features/core.js': "// core\ndocument.addEventListener('keydown', () => 1);\n" }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes(`keyboard: src/soup/features/core.js: listens to keydown itself; a key goes through the site's map and ${MANAGER}`));
  });

  it('finds a key whose page the site\'s registry does not describe, and takes a key of no page as one of every page', () => {
    const build = { scripts: { parts: ['src/soup/features/core.js', MANAGER] } };
    const core = "// core\nonKey('find', () => 1);\n";
    const made = (page) => tree({
      'src/soup/build.json': build, 'src/soup/features/core.js': core, [MANAGER]: '// the manager\n',
      'src/soup/pages.json': { pages: { 'soup/index.html': { name: 'Soup' } }, states: [] },
      'src/soup/config/keyboard.json': { keys: [{ keys: ['f'], action: 'find', ...(page ? { page } : {}) }], browser: [] },
    });
    const stray = runCheck('keyboard', made('soup/nowhere.html'));
    assert.ok(stray.lines.includes('keyboard: src/soup: the key of "find" names the page soup/nowhere.html, which pages.json does not describe'), stray.lines.join('\n'));
    assert.equal(runCheck('keyboard', made(null)).code, 0);
    assert.equal(runCheck('keyboard', made('soup/index.html')).code, 0);
  });

  it('finds a map that holds a key where build.json lists no manager', () => {
    const result = runCheck('keyboard', tree({ 'src/soup/build.json': { scripts: { parts: ['src/soup/features/core.js'] } } }));
    assert.ok(result.lines.includes(`keyboard: src/soup: build.json lists no ${MANAGER}`));
  });
});

describe('Family key reservations', () => {
  after(removeTrees);

  it('FR.27 rejects a planted product action on a family key', () => {
    const result = runCheck('keyboard', tree({
      'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
      'src/soup/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'find' }] },
    }));
    assert.equal(result.code, 1);
    assert.match(result.lines.join('\n'), /Escape.*family.*closeTopLayer/i);
  });
});

it('refuses a missing core even when the keyboard dispatcher is first', () => {
  const handler = 'src/soup/features/other.js';
  for (const [map, source] of [
    [{ keys: [{ keys: ['f'], action: 'find' }], browser: [] }, "onKey('find', () => 1);"],
    [{ keys: [], browser: [{ keys: ['Tab'] }] }, ''],
  ]) for (const parts of [[MANAGER, handler], [handler, MANAGER]]) {
    const result = runCheck('keyboard', tree({
      'src/soup/build.json': { scripts: { parts } },
      'src/soup/config/keyboard.json': map,
      [handler]: source,
    }));
    assert.equal(result.code, 1, result.lines.join('\n'));
    assert.ok(result.lines.includes('keyboard: src/soup: build.json lists no src/soup/features/core.js'));
  }
});

it('permits a first-position dispatcher without a core for any app with an empty key map', () => {
  for (const site of ['specimen']) {
    const root = makeTree({
      ['src/' + site + '/build.json']: { scripts: { parts: [MANAGER] } },
      ['src/' + site + ('/config/') + 'keyboard.json']: { keys: [], browser: [] },
      'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
      [MANAGER]: '',
    });
    const lawful = runCheck('keyboard', root);
    assert.equal(lawful.code, 0, lawful.lines.join('\n'));
    assert.equal(lawful.last, 'keyboard: 1 key maps read, 1 script parts read, 0 findings');
  }
});

it('a guarded quiz entry binds the family keyboard once and only after initialization', t => {
  t.after(removeTrees);
  const core = 'src/cloudballoon/adapters/core.mjs';
  const entry = 'src/cloudballoon/quiz-page.mjs';
  const tree = calls => makeTree({
    'src/cloudballoon/build.json': { scripts: { entry } },
    'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
    'src/cloudballoon/config/keyboard.json': { keys: [] },
    [MANAGER]: 'export function bindKeyboard() {}',
    [core]: 'export function initializeQuizPage() { if (!main) return false; return true; }',
    [entry]: 'import { initializeQuizPage } from "./adapters/core.mjs"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; export async function startPage() { ' + calls + ' }',
  });
  const good = runCheck('keyboard', tree('if (!initializeQuizPage()) return; bindKeyboard();'));
  assert.equal(good.code, 0, good.lines.join('\n'));
  assert.equal(good.last, 'keyboard: 1 key maps read, 3 script parts read, 0 findings');
  const reversed = runCheck('keyboard', tree('bindKeyboard(); if (!initializeQuizPage()) return;'));
  assert.equal(reversed.code, 1);
  assert.equal(reversed.last, 'keyboard: 1 key maps read, 3 script parts read, 1 finding');
  const guardedCall = runCheck('keyboard', tree('if (!initializeQuizPage()) return bindKeyboard(); bindKeyboard();'));
  assert.equal(guardedCall.code, 1);
  assert.equal(guardedCall.last, 'keyboard: 1 key maps read, 3 script parts read, 1 finding');
});

it("accepts a refusing Forest initializer guard but not a void Soup initializer guard", t => {
  t.after(removeTrees);
  for (const [site, core, initializer, body, expected] of [
    ["cloudforest", "board-page.mjs", "initializeBoardPage", "if (!main) return false; return true;", 0],
    ["cloudsoup", "reference-page.mjs", "initializeReferencePage", "", 1],
  ]) {
    const entry = "src/" + site + "/entry.mjs";
    const root = makeTree({
      ["src/" + site + "/build.json"]: { scripts: { entry } },
      ["src/" + site + "/config/keyboard.json"]: { keys: [] },
      "src/shared/config/keyboard.json": { keys: [{ keys: ["Escape"], action: "closeTopLayer" }] },
      [MANAGER]: "export function bindKeyboard() {}",
      ["src/" + site + "/" + core]: "export function " + initializer + "() {" + body + "}",
      [entry]: `import { ${initializer} } from "./${core}"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; export function startPage() { if (!${initializer}()) return; bindKeyboard(); }`,
    });
    const result = runCheck("keyboard", root);
    assert.equal(result.code, expected, result.lines.join("\n"));
  }
});
