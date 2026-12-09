// The Setup radios and Start share the visit's selected question duration.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { lengthPreference } from '../../../src/cloudballoon/engine/answer-clock.mjs';
import { start } from '../../../src/cloudballoon/engine/sitting.mjs';
import { say } from '../../../src/cloudballoon/build/locales.mjs';
import { offeredRules as rules, question, signalAt } from './fixtures.mjs';

it('Set the quiz renders the three time radios and carries their selection into a fresh sitting', () => {
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      dataset: {}, addEventListener(type, callback) { this[type] = callback; }, replaceChildren() {},
    });
    return elements.get(selector);
  }
  const code = [
    'src/apps/cloudballoon/lib/engine/quiz-availability.mjs',
    'src/apps/cloudballoon/lib/quiz-setup.mjs',
    'src/apps/cloudballoon/components/views/quiz/setup-options.js',
    'src/apps/cloudballoon/features/managers/session/start-sitting.js',
    'src/apps/cloudballoon/features/question-part-loader.js',
    'src/apps/cloudballoon/features/set-quiz.js',
  ].map(path => readFileSync(resolveSourceUrl(path), 'utf8').replace(/^export /gm, '')).join('\n');
  const questionForDraw = question('one');
  const scope = element('row');
  scope.dataset = { area: 'A', name: 'Area A' };
  element('.lengths').closest = () => element('fieldset');
  const context = {
    $: element, row: scope, rows: [], D_SET: '#d-set', TIME_CHOICES: '.times', LENGTH_CHOICES: '.lengths',
    window: { FamilyParts: { start: () => ({}) } }, preference: lengthPreference(rules),
    catalogue: { areas: { A: Array(80) } },
    RULES: rules, SECONDS_PER_MINUTE: 60, MS_PER_SECOND: 1000, say, escapeHtml: String,
    put: (el, key, values) => { el.textContent = say(key, values); },
    historyManager: { answered: () => [],  },
    seeded: () => () => 0, crypto: { getRandomValues: bytes => bytes }, activeParts: [{}],
    drawQuestions: () => ({ questions: [questionForDraw], areasRestarted:[], choiceOrders: {one:['a','b','c']} }),
    start, signalAt, clockAvailable: () => true, performance: { now: () => 0 },
    pendingSignals: [], document: {}, dialog: null, SIGNAL_LOG: '.signal-log', sittingNumber: 0,
  };
  let opened;
  context.consume = result => { opened = result.state; };
  const script = createContext(context);
  runInContext(code + '\ncapacity = poolSizeFor(row); drawSet(capacity, preference.open(capacity))', script);
  runInContext('drawSet(19, preference.open(19))', script);
  assert.equal(element('fieldset').hidden, true);
  assert.equal(element('.lengths').innerHTML, '');
  assert.equal(elements.has('.set-pool-length'), false);

  runInContext('drawSet(20, preference.open(20))', script);
  assert.equal(element('fieldset').hidden, false);
  assert.match(element('.lengths').innerHTML, /value="20" checked/);
  assert.match(element('.lengths').innerHTML, /value="40" disabled/);
  const radios = element('.times').innerHTML;
  assert.deepEqual([...radios.matchAll(/value="(\d+)"( checked)?><span>([^<]+)/g)].map(([,value,checked,label]) =>
    [value, Boolean(checked), label]), [['60',true,'1 min'],['120',false,'2 min'],['180',false,'3 min']]);
  element('.times').change({ target: { value: '120' } });
  element('.lengths').change({ target: { value: '40' } });
  runInContext('begin()', script);
  assert.equal(opened.remainingMs, 120000);
});
