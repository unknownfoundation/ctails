// Exercise the production quiz through the rendered setup, loader and answer controls.
import { copyFixtureFiles, resolveSourceUrl } from '../../lib/roots.mjs';
import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { renderListScript } from '../../../scripts/build/parts.mjs';
import { page as renderPage } from '../../../src/apps/cloudballoon/components/page/page.mjs';
import { copySourceFiles, makeTree, removeTrees } from '../checks/tree.mjs';
import { pool } from './fixtures.mjs';
import { lengthChoices, openArea, openQuizPage, playQuiz } from './startup-page.mjs';

const APP = 'src/apps/cloudballoon';
const BUNDLER = 'scripts/build/js.mjs';
const read = path => readFileSync(resolveSourceUrl(path), 'utf8');
const gzip = value => gzipSync(JSON.stringify(value)).toString('base64');
const html = renderPage();
const catalogueMarkup = /(<script type="application\/json" id="catalogue">)([^<]+)(<\/script>)/;
const { rows } = JSON.parse(html.match(catalogueMarkup)[2]);
const capacities = { compute: 82, storage: 40, cost: 18 };
const questionWithReasons = 'storage/000';
const parts = Object.fromEntries(rows.filter(id => id !== 'all').map(id => {
  const { questions } = pool(id, capacities[id] ?? 1);
  return [id, { id, areaName: { name: id, field: 'fixture#area' }, groups: {},
    services: { [id + '/s']: { reportName: 'Service', reportField: 'fixture#service',
      name: 'Service', href: '../cloudsoup/service.html', field: 'fixture#service' } },
    questions: questions.map(question => {
      const playable = { ...question, kind: 'which', ask: `Question about ${question.id}` };
      if (question.id !== questionWithReasons) return playable;
      const reasons = ['The selected option only works in one zone.', 'The unpicked option needs a public network.', 'The right option reaches both zones.'];
      return { ...playable, field: 'fixture#question', rests_on: ['right'],
        thread: ['picked', 'unpicked', 'right'].map(pointer => ({ pointer, card: { area: id, service: 's' },
          pages: ['https://docs.aws.amazon.com/example.html'] })),
        choices: question.choices.map((choice, index) =>
          ({ ...choice, statement: { text: reasons[index], pointer: ['picked', 'unpicked', 'right'][index] } })) };
    }) }];
}));
const areas = Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, part.questions.map(question => question.id)]));
const reviewQuestion = areas.storage[0];
const envelope = { fingerprint:'fixture', areaIds: gzip(areas), rows,
  reviewCases: { longstem: { id: reviewQuestion, area: 'storage' } }, review: { length: 1, misses: [] } };
const answerKey = 'cloudballoon.answered.storage';
let bundle;

before(() => {
  const manifest = JSON.parse(read(APP + '/build.json'));
  const paths = [BUNDLER, 'scripts/build/review-addresses.mjs', 'scripts/build/registered-queries.mjs', 'scripts/build/code-walk.mjs', APP + '/build.json', APP + '/pages.json', APP + '/consts/keyboard.json', 'src/family/consts/keyboard.json', ...manifest.scripts.parts];
  const root = makeTree();
  copySourceFiles(root);
  copyFixtureFiles(root, paths);
  const build = spawnSync(process.execPath, [join(root, BUNDLER), 'cloudballoon'], {
    encoding: 'utf8', env: { ...process.env, SITE_REVIEW_ADDRESSES: '1' },
  });
  assert.equal(build.status, 0, build.stderr || build.stdout);
  bundle = readFileSync(join(root, APP, 'dist', manifest.scripts.out), 'utf8');
});
after(removeTrees);

function madePage(search, { catalogue = JSON.stringify(envelope), delay = false, savedAnswers } = {}) {
  const compressed = Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, gzip(part)]));
  return openQuizPage({ search, bundle, savedAnswers, delay,
    html: html.replace(catalogueMarkup, (_, open, value, close) => open + catalogue + close),
    loadPart(file, window) {
      if (file === 'parts.js') return renderListScript(Object.entries(compressed).map(([name, content]) =>
        ({ name, file: name + '.js', checksum: window.FamilyParts.checksumOf(content) })));
      const name = file.slice(0, -3);
      return 'window.FamilyParts.register(' + JSON.stringify(name) + ',' + JSON.stringify(compressed[name]) + ');';
    },
  });
}

it('openArea waits for Start through a slow area decode', async () => {
  const page = madePage('');
  await page.ready;
  let turns = 0;
  let disabledWhileDecoding;
  let decoded;
  page.decodeNext(response => {
    disabledWhileDecoding = page.start.disabled;
    decoded = (async () => {
      while (turns < 2500) {
        await setImmediate();
        turns++;
      }
      return response.json();
    })();
    return decoded;
  });
  try {
    await openArea(page, 'storage');
    assert.equal(disabledWhileDecoding, true);
    assert.equal(turns, 2500);
    assert.equal(page.start.disabled, false);
    assert.deepEqual(page.logged, []);
  } finally {
    await decoded;
  }
});

it('openArea promptly reports an area decode failure', { timeout: 10000 }, async () => {
  const page = madePage('');
  await page.ready;
  page.decodeNext(() => Promise.reject(new Error('planted decode failure')));
  await assert.rejects(openArea(page, 'storage'), {
    message: /Setup loaded storage: Start is disabled; logged errors: planted decode failure/,
  });
  assert.equal(page.start.disabled, true);
  assert.equal(page.notice().words, 'The questions didn’t load.');
  assert.deepEqual(page.logged, ['planted decode failure']);
});

it('a delayed decode failure opens Setup with Retry before a requested dialog', async () => {
  const page = madePage('?dialog=about', { delay: true });
  const retry = () => page.retryNotice();
  assert.equal(page.set.open, false);
  page.failDecode();
  await page.ready;
  assert.deepEqual(page.logged, ['planted decode failure']);
  assert.equal(page.set.open, true);
  assert.equal(page.select('#d-about').open, false);
  assert.equal(page.notice().words, 'The questions didn’t load.');
  assert.equal(page.start.disabled, true);
  assert.equal(typeof page.notice()?.retry, 'function');
  assert.deepEqual(page.requests, []);
  await retry();
  assert.equal(page.set.open, false);
  assert.equal(page.select('#d-about').open, true);
});

it('registers one storage listener for the visit, including when catalogue startup is retried', async () => {
  const page = madePage('', { delay: true });
  assert.equal(page.notifyStorage(), 1);
  page.failDecode();
  await page.ready;
  assert.equal(page.notifyStorage(), 1);
  await page.retryNotice();
  assert.equal(page.notifyStorage(), 1);
});

it('a storage refusal reports unavailable answers and leaves setup reachable', async () => {
  const page = madePage('');
  page.storage.getItem = () => { throw new DOMException('Refused', 'SecurityError'); };
  await page.ready;
  assert.equal(page.notice().words,'This browser won’t keep the questions you answered right, so each visit starts over.');
  await openArea(page, 'compute');
  assert.equal(page.set.open, true);
});

it('a corrupt save reports lost answers and clears the saved record', async () => {
  const page = madePage('', { savedAnswers: { [answerKey]: '{' } });
  await page.ready;
  assert.equal(page.notice().words, 'Your saved right answers couldn’t be restored, so questions you answered may come up again.');
  assert.equal(page.storage.getItem(answerKey), null);
});

it('setup keeps the name and source of the selected area together', async () => {
  const page = madePage('?state=setup&area=storage');
  await page.ready;
  for (const [id, name] of [['storage', 'Storage'], ['compute', 'Compute']]) {
    if (id === 'compute') {
      await page.select('[data-do="back"]').click();
      await openArea(page, id);
    }
    const source = page.select(`.qz[data-area="${id}"] .qz-name`);
    const target = page.select('.set-name');
    assert.equal(target.textContent, name);
    assert.ok(source.getAttribute('data-field'));
    assert.equal(target.getAttribute('data-field'), source.getAttribute('data-field'));
  }
});

it('Retry resumes the requested review and opens its area and question', async () => {
  const page = madePage('?state=longstem&q=1', { delay: true });
  page.failDecode();
  await page.ready;
  assert.equal(page.start.disabled, true);
  await page.retryNotice();
  assert.equal(page.select('.world').dataset.state, 'question');
  assert.equal(page.select('.question.is-current').dataset.question, reviewQuestion);
  assert.deepEqual(page.requests, ['parts.js', 'storage.js']);
});

it('BM.02 D02 and D18 Retry returns Setup to ready and clears its announced status', async () => {
  const page = madePage('?state=setup&area=cost', { delay: true });
  const status = page.select('.set-load [role="status"]');
  const retry = () => page.retryNotice();
  page.failDecode();
  await page.ready;
  assert.equal(page.notice().words, 'The questions didn’t load.');
  assert.equal(status.textContent, '');
  assert.equal(status.getAttribute('data-label'), null);
  assert.equal(page.start.disabled, true);
  assert.equal(page.start.hidden, false);
  assert.equal(typeof page.notice()?.retry, 'function');

  await retry();
  assert.equal(page.set.open, true);
  assert.equal(page.select('.set-name').textContent, 'Cost');
  assert.equal(page.start.disabled, false);
  assert.equal(page.start.hidden, false);
  assert.equal(page.notice(), null);
  assert.equal(status.textContent, '');
  assert.equal(status.getAttribute('data-label'), null);
  assert.equal(status.getAttribute('data-label-fill'), null);
});

it('BN.04 submitting a wrong choice puts the recorded reasons under their choices', async () => {
  const page = madePage('?state=longstem&q=1');
  await page.ready;
  const card = page.select('.question.is-current');
  assert.equal(card.dataset.question, questionWithReasons);
  await card.querySelector('.choice[data-choice="a"]').click();
  const reasons = card.querySelectorAll('.choice-say').map(paragraph => [paragraph.dataset.field, paragraph.textContent]);
  assert.ok(reasons.some(([field, reason]) => field === 'fixture#question.choices[0].statement.text' &&
    reason === 'The selected option only works in one zone.'));
  assert.ok(reasons.some(([field, reason]) => field === 'fixture#question.choices[2].statement.text' &&
    reason === 'The right option reaches both zones.'));
});

it('N096 Start offers the one answered question after a different quiz ends', async () => {
  const analyticsKey = 'cloudballoon.answered.analytics';
  const record = '{"v":2,"fingerprint":"fixture","ids":["analytics/000"]}';
  const page = madePage('', { savedAnswers: { [analyticsKey]: record } });
  await page.ready;
  await openArea(page, 'cost');
  await playQuiz(page, 18);
  await page.select('#end .mh-small a').click();
  assert.equal(page.select('.world').dataset.state, 'home');
  await openArea(page, 'analytics');
  assert.equal(page.select('.set-pool-length'), null);
  await page.start.click();
  assert.equal(page.select('.world').dataset.steps, '1');
  assert.equal(page.select('.question.is-current')?.dataset.question, 'analytics/000');
  assert.equal(page.storage.getItem(analyticsKey), record);
});

it('N099 Start restarts only the exhausted area and leaves both records in order', async () => {
  const storageIds = Array.from({ length: 40 }, (_, index) => 'storage/' + String(index).padStart(3, '0'));
  const storageRecord = JSON.stringify({ v: 2, fingerprint:'fixture', ids: [...storageIds].reverse() });
  const computeKey = 'cloudballoon.answered.compute';
  const computeRecord = '{"v":2,"fingerprint":"fixture","ids":["compute/001","compute/000"]}';
  const page = madePage('', { savedAnswers: { [answerKey]: storageRecord, [computeKey]: computeRecord } });
  await page.ready;
  await openArea(page, 'storage');
  await page.select('input[name="len"][value="40"]').click();
  await page.start.click();
  assert.equal(page.select('.restart-say').textContent, 'All answered. The questions start over.');
  assert.equal(page.select('.world').dataset.steps, '40');
  assert.equal(page.storage.getItem(answerKey), storageRecord);
  assert.equal(page.storage.getItem(computeKey), computeRecord);
  const dealt = [];
  for (const _ of storageIds) {
    const card = page.select('.question.is-current');
    dealt.push(card.dataset.question);
    await card.querySelector('.choice[data-choice="a"]').click();
    await card.querySelector('.next').click();
  }
  assert.deepEqual(dealt.sort(), storageIds);
  assert.equal(page.select('.world').dataset.state, 'end');
  assert.equal(page.storage.getItem(answerKey), storageRecord);
  assert.equal(page.storage.getItem(computeKey), computeRecord);
});

const reviewHistory = '{"v":2,"fingerprint":"fixture","ids":["storage/000","storage/001"]}';

it('N104 a drawn review verdict keeps the saved answer IDs in order', async () => {
  const page = madePage('?state=right&area=storage&q=1', { savedAnswers: { [answerKey]: reviewHistory } });
  await page.ready;
  assert.equal(page.select('.question.is-current.is-right')?.dataset.question, 'storage/000');
  assert.equal(page.storage.getItem(answerKey), reviewHistory);
});

it('N104 manually answering a review keeps the saved answer IDs in order', async () => {
  const page = madePage('?state=question&area=storage&q=1&steps=2', { savedAnswers: { [answerKey]: reviewHistory } });
  await page.ready;
  for (const id of ['storage/000', 'storage/001']) {
    const card = page.select('.question.is-current');
    assert.equal(card.dataset.question, id);
    await card.querySelector('.choice[data-choice="c"]').click();
    assert.equal(page.select('.world').dataset.state, 'right');
    assert.equal(page.storage.getItem(answerKey), reviewHistory);
    await card.querySelector('.next').click();
  }
});

it('N104 a correct ordinary answer is written to the live history', async () => {
  const page = madePage('', { savedAnswers: { [answerKey]: reviewHistory } });
  await page.ready;
  await openArea(page, 'analytics');
  await page.start.click();
  const card = page.select('.question.is-current');
  assert.equal(card.dataset.question, 'analytics/000');
  await card.querySelector('.choice[data-choice="c"]').click();
  assert.equal(page.select('.world').dataset.state, 'right');
  assert.equal(page.storage.getItem('cloudballoon.answered.analytics'), '{"v":2,"fingerprint":"fixture","ids":["analytics/000"]}');
  assert.equal(page.storage.getItem(answerKey), reviewHistory);
});

it('shows all three lengths and disables only those outside the selected pool', async () => {
  const page = madePage('?state=setup&area=compute&length=60');
  await page.ready;
  assert.deepEqual(lengthChoices(page), [[20, false, false], [40, false, false], [60, false, true]]);
  for (const [id, choices] of [
    ['storage', [[20, false, false], [40, false, true], [60, true, false]]],
    ['cost', [[20, true, false], [40, true, false], [60, true, false]]],
    ['all', [[20, false, false], [40, false, false], [60, false, true]]],
  ]) {
    await page.select('[data-do="back"]').click();
    await openArea(page, id);
    if (id === 'cost') {
      assert.equal(page.select('.set-len').hidden, true);
      assert.equal(page.select('.set-pool-length'), null);
    } else assert.deepEqual(lengthChoices(page), choices);
  }
  assert.deepEqual(page.logged, []);
});

it('opens the nearest offered length from each older setup address', async () => {
  for (const retired of [80, 100]) {
    const page = madePage('?state=setup&area=all&length=' + retired);
    await page.ready;
    assert.equal(page.select('.set-pool-length'), null);
    assert.deepEqual(lengthChoices(page), [[20, false, false], [40, false, false], [60, false, true]]);
    assert.deepEqual(page.logged, []);
  }
});

it('keeps a saved answer out of the entire sitting while enough unanswered questions remain', async () => {
  const address = '?state=setup&area=storage';
  const control = madePage(address);
  await control.ready;
  const baseline = await playQuiz(control, 20);
  const answeredId = baseline[0];
  const saved = madePage(address, { savedAnswers: { [answerKey]: JSON.stringify({ v: 2, fingerprint:'fixture', ids: [answeredId] }) } });
  await saved.ready;
  const dealt = await playQuiz(saved, 20);
  assert.equal(new Set(dealt).size, 20);
  assert.ok(dealt.every(id => areas.storage.includes(id)));
  assert.ok(!dealt.includes(answeredId), 'previously answered ' + answeredId + ' was dealt');
});

it('RR.03 Start new keeps the selected topic, time and length and leaves the preceding questions out', async () => {
  const prior = ['cost/000', 'cost/001'];
  const earlier = areas.cost.slice(2);
  const page = madePage('?state=summit&area=cost&time=120&steps=2', {
    savedAnswers: { 'cloudballoon.answered.cost': JSON.stringify({ v: 2, fingerprint:'fixture', ids: earlier }) },
  });
  await page.ready;
  assert.equal(page.select('.world').dataset.state, 'summit');
  const again = page.select('.end-summit .again');
  assert.equal(again.textContent.trim(), 'Start new');
  await again.click();
  assert.equal(page.set.open, false);
  assert.match(page.document.title, /Cost/);
  const card = () => page.select('.question.is-current');
  assert.equal(card().querySelector('.counter').textContent.trim(), 'Question 1 of 2');
  assert.equal(card().querySelector('.timer-fig').textContent.trim(), '2:00');
  const dealt = [card().dataset.question];
  await card().querySelector('.choice').click();
  await card().querySelector('.next').click();
  dealt.push(card().dataset.question);
  assert.deepEqual(dealt.sort(), ['cost/002', 'cost/003']);
  assert.ok(dealt.every(id => !prior.includes(id)));
});

it('Climb again starts a new draw of the completed sitting length', async () => {
  const page = madePage('?state=setup&area=cost&length=60');
  await page.ready;
  await playQuiz(page, 18);
  const world = page.select('.world');
  const surface = world.dataset.state === 'summit' ? '#summit-h' : '#end-h';
  const again = page.select(surface).parentElement.querySelector('.again');
  await again.click();
  assert.equal(world.dataset.state, 'question');
  assert.equal(world.dataset.steps, '18');
  assert.ok(page.select('.question.is-current').dataset.question);
});

it('keeps an exact-fit length available after confirming an answer', async () => {
  const page = madePage('?state=setup&area=storage&length=40');
  await page.ready;
  assert.deepEqual(lengthChoices(page), [[20, false, false], [40, false, true], [60, true, false]]);
  const dealt = await playQuiz(page, 40);
  assert.ok(JSON.parse(page.storage.getItem(answerKey)).ids.some(id=>dealt.includes(id)));
  await page.select('#end .mh-small a').click();
  await openArea(page, 'storage');
  assert.deepEqual(lengthChoices(page), [[20, false, false], [40, false, true], [60, true, false]]);
});


it('checks 40 at each end of the length-retention press scene', async () => {
  const scenes = JSON.parse(read('tests/presses/cloudballoon.json'));
  const scene = scenes.find(candidate => candidate.name.startsWith('choose a length,'));
  assert.ok(scene);
  const page = madePage(scene.state);
  await page.ready;
  const checks = [];
  for (const step of scene.steps) {
    if (step.press?.startsWith('.qz')) {
      await openArea(page, page.select(step.press).dataset.area);
    } else if (step.press) {
      const control = page.select(step.press);
      if (step.press.includes('40')) assert.equal(control.localName, 'label');
      await control.click();
    } else if (step.expect) {
      const picked = page.select(step.expect);
      assert.ok(picked?.checked, step.instruction);
      assert.equal(picked.value, '40');
      assert.equal(picked.closest('#d-set').open, true);
      checks.push(page.set.dataset.area);
    }
  }
  assert.deepEqual(checks, ['storage', 'compute']);
});

it('offers the same radio markup for length and time and reads the pool once per Setup draw', async () => {
  const page = madePage('?state=setup&area=storage');
  await page.ready;
  const rendered = page.set.querySelectorAll('.len-choice');
  assert.deepEqual(rendered.map(label => label.firstElementChild.getAttribute('name')),
    ['len', 'len', 'len', 'time', 'time', 'time']);
  assert.equal(bundle.match(/class="len-choice btn btn-quiet"/g)?.length, 1);
  const draw = bundle.match(/function drawSet\([^)]*\) \{([\s\S]*?)\n  \}/)?.[1];
  assert.ok(draw);
  assert.equal((draw.match(/(?:poolSizeFor|offerFor)\(/g) ?? []).length, 0,
    'the draw receives capacity and the offer from Setup');
});

for (const [name, catalogue] of [
  ['malformed outer JSON', '{'],
  ['an unreadable area map', JSON.stringify({ ...envelope, areaIds: gzip(null) })],
  ['an area missing from the rows’ membership', JSON.stringify({ ...envelope, areaIds: gzip({ compute: ['first'] }) })],
]) {
  it(`BM.05 R016 offers Retry and names the catalogue failure for ${name}`, async () => {
    const page = madePage('', { catalogue });
    await page.ready;
    assert.equal(page.set.open, true);
    assert.equal(page.start.disabled, true);
    assert.equal(typeof page.notice()?.retry, 'function');
    assert.equal(page.notice().words, 'The questions didn’t load.');
    assert.deepEqual(page.requests, []);
  });
}
