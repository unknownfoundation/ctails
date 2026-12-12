// Bundled module readers follow the actual entry, including privately named modules.
import assert from 'node:assert/strict';
import { after, it } from 'node:test';
import { makeTree, removeTrees, runCheck } from './tree.mjs';
import { scriptKindFindings, scriptMembership } from '../../../scripts/check/script-kinds/judge.mjs';

const SITE = 'src/cloudsunset/';
const ENTRY = SITE + 'register-entry.mjs';
const CORE = SITE + 'chronology/core.mjs';
const FEATURE = SITE + 'managers/register/find.mjs';
const KEYBOARD = 'src/shared/interaction/keyboard.mjs';
const SOUND = 'src/shared/sound/sound-preference.mjs';

function moduleTree(feature, start = 'initializeRegister(); bindKeyboard(); bindFind();') {
  return makeTree({
    [SITE + 'build.json']: { scripts: { out: 'cloudsunset/sunset.js', entry: ENTRY } },
    [SITE + 'config/keyboard.json']: { keys: [{ keys: ['f'], action: 'find' }] },
    [SITE + 'pages.json']: { pages: { 'cloudsunset/index.html': { params: { sound: 'Sound', find: 'Find' } } } },
    'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
    [ENTRY]: 'import { initializeRegister } from "./chronology/core.mjs"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; import { bindFind } from "./managers/register/find.mjs"; export function startPage() { ' + start + ' }',
    [CORE]: 'export const PARAM = { find: "find" }; export function initializeRegister() { if (!document.querySelector("#filter")) return false; return true; }',
    [FEATURE]: 'import { PARAM } from "../../chronology/core.mjs"; import { onKey } from "../../../shared/interaction/keyboard.mjs"; export function bindFind() { onKey("find", () => PARAM.find); ' + feature + ' }',
    [KEYBOARD]: 'export function bindKeyboard() { document.addEventListener("keydown", () => {}); } export function onKey() {}',
    [SOUND]: "const SOUND_PARAM = 'sound';",
  });
}
after(removeTrees);

it('hooks reads the entry closure and diagnoses the same selector in two modules', () => {
  const clean = runCheck('hooks', moduleTree(''));
  assert.equal(clean.code, 0, clean.stderr);
  assert.equal(clean.last, 'hooks: 4 script parts read, 1 hooks read, 0 findings');
  const planted = runCheck('hooks', moduleTree('document.querySelector("#filter");'));
  assert.equal(planted.code, 1);
  assert.ok(planted.lines.some(line => line.includes('the hook "#filter" is written 2 times')));
});

it('params reads the entry closure and diagnoses an unregistered parameter', () => {
  const clean = runCheck('params', moduleTree(''));
  assert.equal(clean.code, 0, clean.stderr);
  assert.equal(clean.last, 'params: 2 registered parameters read, 4 script parts read, 0 findings');
  const planted = runCheck('params', moduleTree('params.get(PARAM.other);'));
  assert.equal(planted.code, 1);
  assert.ok(planted.lines.some(line => line.includes('reads PARAM.other')));
});

it('keyboard reads the entry closure and diagnoses an independent listener', () => {
  const clean = runCheck('keyboard', moduleTree(''));
  assert.equal(clean.code, 0, clean.stderr);
  assert.equal(clean.last, 'keyboard: 1 key maps read, 4 script parts read, 0 findings');
  const planted = runCheck('keyboard', moduleTree('document.addEventListener("keydown", () => {});'));
  assert.equal(planted.code, 1);
  assert.ok(planted.lines.some(line => line.includes('listens to keydown itself')));
});

it('keyboard requires one explicit dispatcher call after the core in the module entry', () => {
  for (const start of ['bindKeyboard(); initializeRegister(); bindFind();', 'initializeRegister(); bindFind();', 'initializeRegister(); bindKeyboard(); bindKeyboard(); bindFind();']) {
    const planted = runCheck('keyboard', moduleTree('', start));
    assert.equal(planted.code, 1);
    assert.ok(planted.lines.some(line => line.includes('bindKeyboard must follow initializeRegister exactly once')));
  }
});

it('keyboard recognises the guarded initializer before a dispatcher call', () => {
  const accepted=runCheck('keyboard',moduleTree('','if (!initializeRegister()) return; bindKeyboard(); bindFind();'));
  assert.equal(accepted.code,0,accepted.lines.join('\n'));
  const refused=runCheck('keyboard',moduleTree('','if (!initializeRegister()) return; bindFind(); bindKeyboard();'));
  assert.equal(refused.code,1,refused.lines.join('\n'));
});

for (const [behavior, calls, expected] of [
  ['accepts the Soup initializer', 'initializeReference(); bindKeyboard();', 0],
  ['refuses the unrelated initializer', 'initializeRegister(); bindKeyboard();', 1],
  ['refuses binding before the core', 'bindKeyboard(); initializeReference();', 1],
  ['refuses initializing the core twice', 'initializeReference(); initializeReference(); bindKeyboard();', 1],
]) it('keyboard ' + behavior, () => {
  const site = 'src/cloudsoup/';
  const entry = site + 'reference-entry.mjs';
  const core = site + 'reference-page.mjs';
  const tree = makeTree({
    [site + 'build.json']: { scripts: { out: 'cloudsoup/app.js', entry } },
    [site + 'config/keyboard.json']: { keys: [] },
    'src/shared/config/keyboard.json': { keys: [{ keys: ['Escape'], action: 'closeTopLayer' }] },
    [entry]: 'import { initializeReference } from "./reference-page.mjs"; import { bindKeyboard } from "../shared/interaction/keyboard.mjs"; function initializeRegister() {} export function startPage() { ' + calls + ' }',
    [core]: 'export function initializeReference() {}',
    [KEYBOARD]: 'export function bindKeyboard() {}',
  });
  const result = runCheck('keyboard', tree);
  assert.equal(result.code, expected, result.lines.join('\n'));
  if (expected) assert.ok(result.lines.some(line => line.includes('bindKeyboard must follow initializeReference exactly once')));
  else assert.match(result.last, /0 findings/);
});

it('script kinds accepts an entry closure and refuses an incorrectly spelled module', () => {
  const path = SITE + 'private.js';
  const membership = scriptMembership([{ product: 'cloudsunset', path: SITE + 'build.json', scripts: { entry: ENTRY }, modules: [ENTRY, path] }], []);
  const files = new Map([[ENTRY, 'export function startPage() {}'], [path, '// Internal module']]);
  assert.deepEqual(scriptKindFindings(files, membership.joined, membership), [path + ': module; use .mjs']);
});

it('unimported exports recognises the generated caller of the manifest entry only', () => {
  const clean = runCheck('unimported-exports', moduleTree(''));
  assert.equal(clean.code, 0, clean.lines.join('\n'));
  const extra = makeTree({
    [SITE + 'build.json']: { scripts: { entry: ENTRY } },
    [ENTRY]: 'export function startPage() {} export function other() {}',
  });
  const planted = runCheck('unimported-exports', extra);
  assert.equal(planted.code, 1);
  assert.ok(planted.lines.some(line => line.includes('other has no importer')));
  assert.ok(!planted.lines.some(line => line.includes('startPage has no importer')));
});

it('unimported exports recognises only the deferred entry callable', () => {
  const site='src/cloudforest/';
  const entry=site+'board-entry.mjs', deferred=site+'board-views-entry.mjs';
  const tree=makeTree({
    [site+'build.json']:{scripts:{entry,deferred:{entry:deferred,out:'cloudforest/board-views.js'}}},
    [entry]:'export function startPage() {}',
    [deferred]:'export function startBoardViews() {} export function unused() {}'
  });
  const result=runCheck('unimported-exports',tree);
  assert.equal(result.code,1,result.lines.join('\n'));
  assert.ok(result.lines.some(line=>line.includes('unused has no importer')));
  assert.ok(!result.lines.some(line=>line.includes('startBoardViews has no importer')));
});
