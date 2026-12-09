// Exercises the page's dialog and notice events against a sitting with a scripted clock.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { start, step, controls } from '../../../src/cloudballoon/engine/sitting.mjs';
import { bindReadingSheet } from '../../../src/shared/interaction/reading-sheet.mjs';
import { browserAnswers } from '../../../src/cloudballoon/adapters/answer-history.mjs';
import { question, rules, signalAt, storeOf, wrappedSelectionSource } from './fixtures.mjs';

function page() {
  let at = 0, interval = null, focused = null;
  const elements = new Map(), announcements = [];
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      id: selector.slice(1), matches() { return false; }, hidden: true, dataset: {}, style: { setProperty(key, value) { this[key] = value; } }, toggleAttribute() {},
      addEventListener(type, handler) { this[type === 'close' ? 'closeListener' : type] = handler; },
      focus() { focused = selector; }, scrollIntoView() {},
      showModal() { this.open = true; },
      close() { this.open = false; this.closeListener?.(); },
      querySelector(target) { return element(target); },
      append(line) { announcements.push(line.textContent); },
      cloneNode() { return this; }, replaceChildren() {},
    });
    return elements.get(selector);
  }
  const session = start({ sittingId: 'quiz', scope: 'A', questions: [question('one'), question('two')],
    choiceOrders: { one: ['a', 'b', 'c'], two: ['a', 'b', 'c'] }, rules, signalAt, at });
  const document = element('document');
  document.createElement = () => ({});
  document.hidden = false;
  document.documentElement = { classList: { add() {} } };
  const firstQuiz = element('first quiz');
  firstQuiz.dataset.area = 'A';
  const storage = storeOf();
  const window = { addEventListener() {}, localStorage: storage };
  const notices = [];
  const context = createContext({
    familyNotices: { show: message => notices.push(message.label), withdraw() {} },
    $, $$: selector => selector === '.qz' ? [firstQuiz] :
      selector === '#d-set, #d-leave, #d-away' ? selector.split(', ').map(element) : [],
    qs: [element('card')], end: element('end'),
    document, window, browserAnswers, step, controls, session, lengthPreference() {},
    performance: { now: () => at }, setInterval: fn => { interval = fn; return 1; },
    clearInterval: () => { interval = null; }, ms: () => 1000, MS_PER_SECOND: 1000, moving: () => true,
    put: (el, key) => { el.textContent = key; }, say: key => key, RULES: rules,
    bindReadingSheet, giveBack: el => el.focus(), onFamilyMainAction() {},
    SIGNAL_LOG: '.signal-log', STEM: '.stem', TIMER: '.timer', A_HREF: 'a[href]',
    params: new URLSearchParams(), PARAM: { notice: 'notice' }, set: element('#d-set'),
    openSet() {}, startVisit() {}, D_SET: '#d-set', world: { dataset: { state: 'question' } },
  });
  function $(selector) { return element(selector); }
  const run = code => runInContext(code, context);
  const features = ['managers/session/quiz-visit.js', 'managers/session/answer-timer.js', 'managers/scene/score-flight.js', 'managers/session/question-controls.js', 'managers/session/verdict-presentation.js', 'managers/session/report-presentation.js', 'managers/session/quiz-session.js', 'managers/session/dialogs.js', 'managers/session/about.js', 'adapters/storage-notices.js', 'managers/session/leave-quiz.js'];
  const featureSources = features.map(feature => readFileSync(resolveSourceUrl('src/cloudballoon/' + feature), 'utf8'));
  const clockSource = readFileSync(new URL('../../../scripts/build/clock-figure.mjs', import.meta.url), 'utf8').replace(/^export /gm, '');
  const timerBarSource = readFileSync(new URL('../../../src/cloudballoon/views/quiz/timer-bar.js', import.meta.url), 'utf8');
  run([wrappedSelectionSource, clockSource, ...featureSources, timerBarSource].join('\n'));
  run("initializeQuizVisit({ areas: { A: ['one', 'two'] }, rows: ['A'] }); sitting = session.state; liveCard = qs[0]; runClock()");
  return { run, announcements, notices, document, element, focus: () => focused,
    corruptAnswer() { storage.setItem('cloudballoon.answered.A', '{'); run('refreshHistory()'); },
    refuseStorage() {
      storage.getItem = () => { throw new DOMException('Refused', 'SecurityError'); };
      run('refreshHistory()');
    },
    advance(ms) { at += ms; }, tick() { interval?.(); },
    left: () => run('sitting.remainingMs'), ticking: () => interval !== null };
}

describe('A question behind a dialog', () => {
  for (const [input, modifiers] of [
    ['Control-click', { ctrlKey: true }], ['Command-click', { metaKey: true }],
  ]) {
    it('N101 ' + input + ' leaves the quiz running and a following same-tab click opens Leave', () => {
      const p = page();
      const productLink = {
        target: '', getAttribute: name => name === 'href' ? '../cloudforest/index.html' : null,
        href: '../cloudforest/index.html',
        closest(selector) { return ['a[href]', '.mh-small'].includes(selector) ? this : null; },
      };
      let prevented = 0;
      const click = modifiers => p.document.click({
        target: productLink, preventDefault() { prevented++; }, ...modifiers,
      });
      p.run('sitting = step(sitting, { ...inputTag(), type: "pick", choice: "c", at: 0 }).state');
      p.run('sitting = step(sitting, { ...inputTag(), type: "next", at: 0 }).state; runClock()');
      const sitting = p.run('sitting');
      assert.equal(sitting.index, 1);
      assert.equal(sitting.results.one.outcome, 'right');

      click(modifiers);
      assert.equal(prevented, 0);
      assert.equal(p.element('#d-leave').open, undefined);
      assert.equal(p.run('sitting'), sitting);
      assert.equal(p.ticking(), true);
      p.advance(1000);
      p.tick();
      assert.equal(p.left(), 29000);

      click({});
      assert.equal(prevented, 1);
      assert.equal(p.element('#d-leave').open, true);
      assert.equal(p.ticking(), false);
      p.advance(1000);
      p.tick();
      assert.equal(p.left(), 29000);
      assert.equal(p.run('sitting.results.one.outcome'), 'right');
    });
  }
  for (const id of ['d-leave', 'd-about']) {
    it(id + ' settles the elapsed time and delivers a due signal once after dismissal', () => {
      const p = page();
      p.advance(20000); // Ten seconds left just before the next display tick.
      p.run(id === 'd-about' ? 'openAbout()' : 'openDialog("d-leave")');
      assert.equal(p.left(), 10000);
      assert.equal(p.ticking(), false);
      assert.deepEqual(p.announcements, []);
      p.advance(90000);
      p.document.visibilitychange();
      assert.equal(p.ticking(), false);
      p.run(id === 'd-about' ? 'about.close()' : 'closeDialog()');
      assert.equal(p.left(), 10000);
      assert.deepEqual(p.announcements, ['timer.tenSecondsLeft']);
      p.advance(1000);
      p.tick();
      assert.equal(p.left(), 9000);
      assert.equal(p.announcements.length, 1);
    });
  }
  it('an answer notice leaves the ordinary dialog and hidden-tab pauses in charge', () => {
    const p = page();
    p.advance(20000);
    p.run('openAbout()');
    p.corruptAnswer();
    assert.deepEqual(p.notices, ['notice.lost']);
    assert.equal(p.ticking(), false);
    p.document.hidden = true;
    p.document.visibilitychange();
    p.run('closeDialog()');
    assert.equal(p.ticking(), false);
    p.advance(90000);
    p.document.hidden = false;
    p.document.visibilitychange();
    assert.equal(p.left(), 10000);
    assert.equal(p.ticking(), false);
    p.element('[data-do="resume"]').click();
    assert.equal(p.left(), 10000);
    assert.deepEqual(p.announcements, ['timer.tenSecondsLeft']);
    assert.equal(p.ticking(), true);
  });
  it('FR.26 Escape closes the return window and resumes the clock', () => {
    const p = page();
    p.document.hidden = true;
    p.document.visibilitychange();
    p.advance(90000);
    p.document.hidden = false;
    p.document.visibilitychange();
    assert.equal(p.element('#d-away').open, true);
    assert.equal(p.ticking(), false);
    p.element('#d-away').cancel({ preventDefault() {} });
    assert.equal(p.element('#d-away').open, false);
    assert.equal(p.left(), 30000);
    assert.equal(p.ticking(), true);
  });
  it('draws the bar against this question’s budget and announces the ten-second signal once', () => {
    const p = page();
    p.run('drawTimer()');
    assert.equal(p.element('.timer').style['--run'], 30000);
    p.advance(20000);
    p.tick();
    assert.equal(p.element('.timer').dataset.signal, '10');
    assert.equal(p.element('.timer').style['--run'], 10000, 'the bar runs down over the time left');
    p.tick();
    assert.deepEqual(p.announcements, ['timer.tenSecondsLeft']);
  });
  it('returning behind About waits for both dismissal and a Back press', () => {
    const p = page();
    p.advance(500);
    p.run('openAbout()');
    p.document.hidden = true;
    p.document.visibilitychange();
    p.advance(90000);
    p.document.hidden = false;
    p.document.visibilitychange();
    assert.equal(p.run('dialog.id'), 'd-about');
    p.run('about.close(); closeDialog()');
    assert.equal(p.run('dialog.id'), 'd-away');
    assert.equal(p.ticking(), false);
    p.advance(90000);
    p.element('[data-do="resume"]').click();
    assert.equal(p.left(), 29500);
    p.advance(500);
    p.tick();
    assert.equal(p.left(), 29000);
  });
  for (const [label, report] of [['notice.lost','corruptAnswer'], ['notice.unavailable','refuseStorage']]) {
    it(label+' leaves the question clock running and the question focused', () => {
      const p = page();
      p.element('.stem').focus();
      p[report]();
      assert.deepEqual(p.notices,[label]);
      assert.equal(p.focus(),'.stem');
      assert.equal(p.ticking(),true);
      p.advance(1000);
      p.tick();
      assert.equal(p.left(),29000);
    });
  }
});
