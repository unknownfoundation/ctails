// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
// The Forest page builder can join the engine and its family services into the existing page script.
import { copyFixtureFiles, resolveSourceUrl } from '../../lib/roots.mjs';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { flashGame as flash } from '../../../src/cloudforest/engine/games/game-flash.mjs';
import { ladderGame as ladder } from '../../../src/cloudforest/engine/games/game-ladder.mjs';
import { collectGame as collect } from '../../../src/cloudforest/engine/games/game-collect.mjs';
import { lastCardGame } from '../../../src/cloudforest/engine/games/game-last-card.mjs';
import { copySourceFiles } from '../checks/tree.mjs';

const factoryInputs=Object.fromEntries(await Promise.all(
  [['hands', 'engine/hands.mjs'], ['ranked-supply', 'engine/questions/ranked-supply.mjs'], ['flash-supply', 'engine/games/flash-supply.mjs'], ['offer', 'engine/offer.mjs']].map(async ([name,file])=>
    [name,await import(resolveSourceUrl('src/cloudforest/'+file))])
));
const games = [lastCardGame, collect, ladder, flash];
it('All seven shared game objects are frozen', () => {
  assert.deepEqual(games.filter(game => !Object.isFrozen(game)).map(game => game.id), []);
});

function bundleFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'forest-bundle-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const app = 'src/cloudforest/';
  const manifest = JSON.parse(readFileSync(resolveSourceUrl(app + 'build.json')));
  const builder = 'scripts/build/js.mjs';
  copySourceFiles(root);
  copyFixtureFiles(root, [builder, 'scripts/build/review-addresses.mjs', 'scripts/build/registered-queries.mjs', 'scripts/build/code-walk.mjs',
    app + 'build.json', app + 'pages.json', app + 'config/keyboard.json', 'src/shared/config/keyboard.json', ...manifest.scripts.parts]);
  function build({ review = false } = {}) {
    const env = { ...process.env };
    delete env.SITE_REVIEW_ADDRESSES;
    if (review) env.SITE_REVIEW_ADDRESSES = '1';
    return spawnSync(process.execPath, [join(root, builder), 'cloudforest'], { encoding: 'utf8', env });
  }
  return { root, manifest, parts: manifest.scripts.parts, build };
}

it('The page builder keeps the scheduled games and table layout out of the opening bundle', t => {
  const { parts, build } = bundleFixture(t);
  const engine = ['engine/deck/deck-vocabulary.mjs', 'engine/offer.mjs', 'engine/deck/random-draws.mjs', 'engine/questions/choice-sampling.mjs', 'engine/table-time.mjs', 'engine/table.mjs', 'adapters/checkpoint-keys.mjs', 'engine/checkpoint-version.mjs', 'engine/games/game-collect.mjs'];
  for (const path of ['src/shared/adapters/random.mjs', 'src/cloudforest/adapters/answer-history.mjs', 'src/cloudforest/adapters/table-settings.mjs', 'src/cloudforest/adapters/checkpoint-store.mjs', ...engine.map(name => 'src/cloudforest/' + name)]) {
    assert.equal(parts.filter(part => part === path).length, 1, path);
  }
  for (const name of ['engine/games/game-last-card.mjs', 'engine/games/game-ladder.mjs', 'engine/games/game-flash.mjs']) {
    assert.ok(!parts.includes('src/cloudforest/'+name));
  }
  for (const deferred of JSON.parse(readFileSync(resolveSourceUrl('src/cloudforest/build.json'))).scripts.deferredLayoutParts) {
    assert.ok(!parts.some(part=>resolveSourceUrl(part).href===resolveSourceUrl(deferred).href),deferred);
  }
  const result = build();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /, 0 faults\s*$/);
});

it('RR.01 the Forest page entry routes a typed state only in a review build', t => {
  const { root, manifest, build } = bundleFixture(t);
  const app = 'src/cloudforest';
  const core = app + '/board-page.js';
  const probe = app + '/features/review-route.js';
  mkdirSync(dirname(join(root, probe)), { recursive: true });
  writeFileSync(join(root, probe), 'out.state = address.get(PARAM.state); return;');
  manifest.scripts.parts.splice(manifest.scripts.parts.indexOf(core) + 1, 0, probe);
  writeFileSync(openSourceFiles(root).locate(join(app, 'build.json')), JSON.stringify(manifest));
  for (const [review, state] of [[false, null], [true, 'choose']]) {
    const result = build({ review });
    assert.equal(result.status, 0, result.stderr);
    const out = {};
    runInNewContext(readFileSync(join(root, 'dist', manifest.scripts.out), 'utf8'), {
      out, URLSearchParams, location: { search: '?state=choose' },
      document: { documentElement: {}, getElementById: () => ({}) },
      window: { matchMedia: () => ({}) }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    });
    assert.equal(out.state, state);
  }
});

it('RR.01 the Forest opening head treats typed fixtures as public visits unless opted in', () => {
  const module = resolveSourceUrl('src/cloudforest/early-opening.mjs');
  for (const [review, reserved] of [[false, false], [true, true]]) {
    const env = { ...process.env };
    delete env.SITE_REVIEW_ADDRESSES;
    if (review) env.SITE_REVIEW_ADDRESSES = '1';
    const render = spawnSync(process.execPath, ['--input-type=module', '--eval',
      `import { EARLY } from ${JSON.stringify(module.href)}; console.log(EARLY);`], { encoding: 'utf8', env });
    assert.equal(render.status, 0, render.stderr);
    const reserves = (search, saved) => {
      const documentElement = { dataset: {} };
      runInNewContext(render.stdout, { document: { documentElement }, location: { search }, URLSearchParams,
        addEventListener() {}, window: { localStorage: { getItem: () => saved ? 'cloudforest.table-checkpoint.v18.ladder' : null } } });
      return Object.hasOwn(documentElement.dataset, 'openingTable');
    };
    assert.equal(reserves('?state=choose', false), reserved);
    assert.equal(reserves('', true), true);
  }
});

it('Two engine modules cannot declare the same private top-level function', t => {
  const { root, build } = bundleFixture(t);
  for (const file of ['engine/games/game-collect.mjs', 'engine/questions/ranked-supply.mjs']) {
    appendFileSync(openSourceFiles(root).locate('src/cloudforest/'+file), '\nfunction duplicateTurn() {}\n');
  }
  const result = build();
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /game-collect\.mjs: declares "duplicateTurn", which .*ranked-supply\.mjs declares too/);
  assert.match(result.stdout, /, 1 faults\s*$/);
});

it('AF.07 a repeated manifest path is refused even for a part with only functions', t => {
  const {root,manifest,build} = bundleFixture(t);
  const part='src/cloudforest/engine/questions/source-topic.mjs';
  manifest.scripts.parts=manifest.scripts.parts.filter(path=>path!==part);
  manifest.scripts.parts.push(part,part);
  writeFileSync(openSourceFiles(root).locate('src/cloudforest/build.json'),JSON.stringify(manifest));
  const result=build();
  assert.equal(result.status,1,result.stdout + result.stderr);
  assert.match(result.stderr,/source-topic\.mjs: repeated script part/);
  assert.match(result.stdout,/, 1 faults\s*$/);
});

it('AF.07 the main script includes the source-link functions once', t => {
  const {parts,build}=bundleFixture(t);
  assert.equal(parts.filter(part=>part.endsWith('/source-topic.mjs')).length,1);
  const result=build();
  assert.equal(result.status,0,result.stderr);
});

it('the page loader supplies Ladder and Flash from the deferred factory',()=>{
  const app=new URL('../../../src/cloudforest/',import.meta.url);
  const window={};
  runInNewContext(readFileSync(new URL('../../dist/cloudforest/board-views.js',app),'utf8'),{window,URL});
  const deps={};
  for(const name of ['hands','ranked-supply','flash-supply','offer']){
    Object.assign(deps,factoryInputs[name]);
  }
  const load=runInNewContext(readFileSync(resolveSourceUrl(new URL('managers/table/deferred-board-views.js',app)),'utf8')+'\nreadScheduledGames',{window,...deps});
  assert.equal(load(),load());
  for(const game of [ladder,flash]){
    const bundled=load()[game.id];
    assert.equal(bundled.id,game.id);
    assert.deepEqual([...bundled.phases],game.phases);
  }
});
