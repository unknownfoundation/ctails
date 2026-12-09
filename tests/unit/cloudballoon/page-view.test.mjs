// Exercise the verdict and event handler with their page, clock and sound effects held still.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { E as existingBuildEscape } from '../../../scripts/build/escape.mjs';
import { escapeHtml as E } from '../../../scripts/build/escape.mjs';
import { explanationMark, questionView } from '../../../src/cloudballoon/views/quiz/question-view.mjs';
import { questionSource } from '../../../src/cloudballoon/managers/session/evidence.mjs';
import { reportView } from '../../../src/cloudballoon/views/quiz/report-view.mjs';
import { say } from '../../../src/cloudballoon/build/locales.mjs';
import { QUESTION_POOL as pool, SERVICES_BY_CARD_KEY as SERVICES } from '../../../src/cloudballoon/build/read-catalogue.mjs';
import { parse, textOf } from '../../../scripts/check/html.mjs';
import { choiceFace } from '../../../src/shared/views/controls/choice-face.mjs';
import { renderSourceLinks } from '../../../src/shared/views/sources/source-links.mjs';
import { controls, start, step } from '../../../src/cloudballoon/engine/sitting.mjs';
import { createAnswerHistory as answers } from '../../../src/cloudballoon/adapters/answer-history.mjs';
import { question, rules, signalAt, storeOf, wrappedSelectionSource } from './fixtures.mjs';

const src = new URL('../../../src/apps/cloudballoon/', import.meta.url);
const source = path => readFileSync(resolveSourceUrl(new URL(path,src)), 'utf8');
const questionScript = ['features/managers/scene/score-flight.js', 'features/managers/session/question-controls.js', 'features/managers/session/verdict-presentation.js', 'features/managers/session/report-presentation.js', 'features/question.js'].map(source).join('\n');
function feature(choices = []) {
  const element = { outerHTML: '', addEventListener() {}, replaceChildren() {}, getAttribute() { return 'q1-progress question-time'; }, setAttribute() {} };
  const context = {
    $: () => element, $$: () => [],
    world: { dataset: {} }, window: element, document: element, end: element, qs: [{ cloneNode: () => element }],
    controls: () => ({ question: { id: 'fixture', choices } }), evidence: () => ({ choices }),
    verdictAnswerLinks: () => () => '', renderSourceLinks() {}, say, explanationMark, questionSource, pendingSignals: [], SIGNAL_LOG: '.signal-log', STEM: '.stem', TIMER: '.timer',
    escapeHtml: E, put() {}, drawTimer() {}, stopClock() {}, onFamilyMainAction() {}, ANSWER: '', CHOICES: '.choices', CHOICE: '', CONFIRM_TWO: '', CONFIRM_WORD: '', NEXT: '', NEXT_WORD: '',
  };
  runInNewContext(wrappedSelectionSource + '\n' + questionScript +
    '\nliveCard = {classList:{add(){}}}; sitting = {choiceOrders:{fixture:[]}}; setScore = () => {};', context);
  return { context, element };
}

describe('question adapter', () => {
  it('every unknown event fails by name and both start events have explicit handling', () => {
    const { context } = feature();
    const fire = type => context.consume({ state: null, events: [{ type }] });
    for (const type of ['started', 'retryStarted']) assert.doesNotThrow(() => fire(type));
    assert.throws(() => fire('newQuizEvent'), /newQuizEvent/);
  });

  it('N100 a removed and reselected choice leaves the other choice selected before Confirm', () => {
    const { context } = feature();
    const paired = question('pair');
    paired.choices[0].is_right = true;
    const initial = start({ sittingId: 'visit', scope: 'A', questions: [paired],
      choiceOrders: { pair: ['a', 'b', 'c'] }, at: 0, rules, signalAt }).state;
    const confirm = { setAttribute(name, value) { this[name] = value; } };
    const choices = ['a', 'c'].map(choice => ({
      dataset: { choice }, classList: { toggle() {} },
      setAttribute(name, value) { this[name] = value; },
    }));
    Object.assign(context, {
      controls, CHOICE: '.choice', CONFIRM_TWO: '.confirm',
      $: () => confirm,
      $$: () => choices,
    });
    let state = initial;
    for (const [choice, expected] of [
      ['a', ['true', 'false']], ['c', ['true', 'true']],
      ['a', ['false', 'true']], ['a', ['true', 'true']],
    ]) {
      const transition = step(state, { type: 'pick', choice, id: 'pair', sittingId: 'visit', round: 1, at: 0 });
      context.consume(transition);
      assert.deepEqual(choices.map(button => button['aria-checked']), expected);
      assert.equal(transition.state.phase, 'question');
      state = transition.state;
    }
    assert.equal(confirm['aria-disabled'], 'false');
    assert.deepEqual(state.results, {});
  });

  it('N104 the quiet answer consumer leaves an existing live history in place', () => {
    const { context } = feature();
    const storeKey = 'cloudballoon.answered.A';
    const liveRecord = JSON.stringify({ v: 2, fingerprint:'fixture', ids: ['one', 'two'] });
    const store = storeOf({ [storeKey]: liveRecord });
    const areas = { A: ['one', 'two'] };
    const areaHistory = () => answers({ store, areas, fingerprint:'fixture' });
    context.historyManager = areaHistory();
    runInNewContext('showVerdict = () => {}', context);
    const initial = start({ sittingId: 'review', scope: 'A', questions: [question('one')],
      choiceOrders: { one: ['a', 'b', 'c'] }, at: 0, rules, signalAt }).state;
    const answered = step(initial, { type: 'pick', choice: 'c', id: 'one', sittingId: 'review', round: 1, at: 0 });
    assert.equal(answered.state.results.one.outcome, 'right');

    context.consume(answered, true);
    assert.equal(store.getItem(storeKey), liveRecord);
    assert.deepEqual(areaHistory().answered('A'), ['one', 'two']);

    context.consume(answered);
    assert.deepEqual(areaHistory().answered('A'), ['two', 'one']);
  });

  it('R10 the choice click handler ignores selected text and records one verdict on a plain click', () => {
    const { context, element } = feature();
    const initial = start({ sittingId: 'review', scope: 'A', questions: [question('one')],
      choiceOrders: { one: ['a', 'b', 'c'] }, at: 0, rules, signalAt }).state;
    const verdicts = [];
    const text = {};
    let selectedText = 'selected words';
    Object.assign(element, {
      classList: { add() {}, remove() {} }, dataset: {}, remove() {},
      cloneNode() { return this; },
      addEventListener(type, listener) { this[type] = listener; },
    });
    Object.assign(context, {
      initial, controls, step, verdicts, performance: { now: () => 0 },
      getSelection: () => ({ anchorNode: text, toString: () => selectedText }),
      questionView, choiceFace, runClock() {}, world: { dataset: {}, classList: { remove() {} } },
    });
    runInNewContext('sitting = initial; drawPicks = () => {}; showVerdict = event => verdicts.push(event); showQuestion(true)', context);
    const choice = { matches: selector => selector === context.CHOICE, contains: node => node === text, dataset: { choice: 'a' } };
    const click = () => element.click({ target: { closest: () => choice }, detail: 1 });

    click();
    assert.deepEqual(verdicts, []);

    selectedText = '';
    click();
    click();
    assert.equal(verdicts.length, 1);
    assert.equal(verdicts[0].outcome, 'wrong');
    assert.deepEqual(verdicts[0].pickedIds, ['a']);
  });

  it('N103 only the expiry cue plays the terminal horn', () => {
    const { context } = feature();
    const played = [];
    context.sound = { play: name => played.push(name) };
    runInNewContext('showVerdict = () => {}', context);
    context.consume({ state: { phase: 'verdict' }, events: [
      { type: 'answered', right: false }, { type: 'verdict' },
    ] });
    assert.deepEqual(played, []);
    context.consume({ state: { phase: 'verdict' }, events: [{ type: 'timeUp' }, { type: 'verdict' }] });
    context.consume({ state: { phase: 'verdict' }, events: [] });
    assert.deepEqual(played, ['late']);
  });
});

it('Balloon builds and bundles the same HTML escaper, which rejects missing values', () => {
  for (const value of [null, undefined]) assert.throws(() => E(value), TypeError);
  assert.equal(E('&<>"'), '&amp;&lt;&gt;&quot;');
  assert.equal(E(0), '0');
  assert.equal(E(''), '');
  const parts = JSON.parse(source('build.json')).scripts.parts;
  assert.ok(parts.includes('scripts/build/escape.mjs'));
});

it('existing site builds retain their string conversion when Balloon rejects missing markup', () => {
  assert.equal(existingBuildEscape(undefined), 'undefined');
  assert.equal(existingBuildEscape(null), 'null');
});

// a pick a report quotes: the missed question's pick for one wrong choice that has a statement of its own
const missedPickLine = (question, choice) => {
  const result = { byService: {}, missed: [{ id: question.id, pickedIds: [choice.id] }], timed: [] };
  const { missed } = reportView({ result, questions: [question], services: SERVICES, say, escape: E, render: renderSourceLinks });
  return textOf(parse(missed).children.flatMap(function find(node) {
    return node.attributes?.class === 'mi-pick' ? [node] : (node.children ?? []).flatMap(find);
  })[0]);
};
const hasOwnStatement = choice => !choice.is_right && choice.statement?.text && choice.statement.text !== choice.text;
const wrongPicks = ends => Object.values(pool.parts).flatMap(({ questions }) => questions).flatMap(question =>
  question.choices.filter(choice => hasOwnStatement(choice) && ends(choice.text)).map(choice => ({ question, choice })));

it('a picked line puts the statement after a pick that ends a sentence without a colon, and after a pick that does not with one', () => {
  const [sentence] = wrongPicks(text => /[.!?]$/.test(text));
  const [name] = wrongPicks(text => !/[.!?]$/.test(text));
  assert.ok(sentence && name, 'the data holds a wrong pick of each kind');
  assert.equal(missedPickLine(sentence.question, sentence.choice), sentence.choice.text + ' ' + sentence.choice.statement.text);
  assert.equal(missedPickLine(name.question, name.choice), name.choice.text + ': ' + name.choice.statement.text);
});

// a missed question's report for one wrong pick, as markup
const missedMarkup = (question, choice) => reportView({ result: { byService: {}, missed: [{ id: question.id, pickedIds: [choice.id] }], timed: [] },
  questions: [question], services: SERVICES, say, escape: E, render: renderSourceLinks }).missed;
const allQuestions = () => Object.values(pool.parts).flatMap(({ questions }) => questions);
const wrongChoicesWithDifference = question => question.choices.filter(choice => !choice.is_right && choice.difference?.text);
const rightStatementsOf = question => question.choices.filter(choice => choice.is_right).flatMap(choice => [choice.statement?.text, choice.text]);

it('a missed question\'s difference is not said again where the right answer\'s own line already says it', () => {
  const repeating = allQuestions().flatMap(question => wrongChoicesWithDifference(question)
    .filter(choice => rightStatementsOf(question).includes(choice.difference.text)).map(choice => ({ question, choice })));
  assert.ok(repeating.length > 0, 'the data holds a wrong choice whose difference is the right answer\'s line');
  for (const { question, choice } of repeating.slice(0, 5)) {
    const markup = missedMarkup(question, choice);
    assert.doesNotMatch(markup, /The difference:/, question.id + ' ' + choice.id);
    assert.equal(markup.split(choice.difference.text.replace(/&/g, '&amp;')).length - 1, 1, 'the line stands once: ' + question.id);
  }
});

it('BM.03 D09 a missed answer keeps a distinct difference without a caption', () => {
  const distinct = allQuestions().flatMap(question => wrongChoicesWithDifference(question)
    .filter(choice => !rightStatementsOf(question).includes(choice.difference.text)).map(choice => ({ question, choice })));
  assert.ok(distinct.length > 0);
  const { question, choice } = distinct[0];
  const detail = missedMarkup(question, choice);
  assert.doesNotMatch(detail, /The difference:/);
  assert.ok(detail.includes(E(choice.difference.text)));
});

it('Home names the empty areas in one sentence from one template, without a comma before or', async () => {
  const emptyAreas = ['Migration', 'Cost', 'Business applications'].map((name, index) => ({
    field: `fixture#areas[${index}].name`, name,
  }));
  const fixture = 'data:text/javascript,' + encodeURIComponent(
    `export const QUIZZES = [], unlistedFields = ${JSON.stringify(emptyAreas)};`);
  const module = resolveSourceUrl(new URL('components/home/home.mjs',src));
  const content = resolveSourceUrl('src/apps/cloudballoon/build/content.mjs').href;
  const homeSource = readFileSync(module, 'utf8').replace(/ from '([^']+)'/g, (_, path) =>
    ` from '${new URL(path, module).href === content ? fixture : new URL(path, module).href}'`);
  const { home } = await import('data:text/javascript,' + encodeURIComponent(homeSource));
  const html = home().match(/<p class="qz-none"[^>]*>[\s\S]*?<\/p>/)[0];
  assert.equal(JSON.parse(source('locales/home.json')).noQuestions, 'No questions on {areas} yet.');
  assert.equal(html.replace(/<[^>]*>/g, ''), 'No questions on Migration, Cost or Business applications yet.');
  assert.match(html, /data-label="home.noQuestions"/);
  const fields = JSON.parse(html.match(/data-label-fill="([^"]+)"/)[1].replaceAll('&quot;', '"')).areas.disjunction;
  const marked = [...html.matchAll(/<span data-field="([^"]+)">([^<]+)<\/span>/g)];
  assert.deepEqual(marked.map(match => match[1]), fields);
  assert.deepEqual(marked.map(match => match[2]), ['Migration', 'Cost', 'Business applications']);
});

it('ordinary review uses its configured length and a drawn example uses the area’s first offer', () => {
  const start = source('features/managers/session/review-sitting.js');
  const chooseLength = start.slice(start.indexOf('  function openReview()'), start.indexOf('    const position ='));
  const context = {
    params: new URLSearchParams(),
    PARAM: { steps: 'steps', signal: 'signal' },
    catalogue: { review: { length: 5 }, reviewCases: { sample: { id: 'card' } } },
    row: { dataset: { area: 'storage' } },
    activeParts: [{ questions: Array.from({ length: 10 }) }],
    capacity: 7,
    preference: { open: capacity => ({ length: capacity }) },
    closeDialog() {},
    REVIEW_STEPS_MAX: 30,
    frozen: 'question',
  };
  const lengthOf = state => runInNewContext(chooseLength + '\nreturn length; }\nopenReview();', { ...context, frozen: state });
  assert.equal(lengthOf('question'), 5);
  assert.equal(lengthOf('sample'), 7);
});
