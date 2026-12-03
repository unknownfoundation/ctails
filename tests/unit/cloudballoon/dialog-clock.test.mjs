// Exercises the page's dialog and notice events against a sitting with a scripted clock.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { start, step, controls } from '../../../src/apps/cloudballoon/lib/quiz.mjs';
import { bindReadingSheet } from '../../../src/family/features/reading-sheet.mjs';
import { browserAnswers } from '../../../src/apps/cloudballoon/features/answers.mjs';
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
  const context = createContext({
    $, $$: selector => selector === '.qz' ? [firstQuiz] :
      selector === '#d-set, #d-leave, #d-away' ? selector.split(', ').map(element) : [],
    qs: [element('card')], end: element('end'),
    document, window, browserAnswers, step, controls, session, lengthPreference() {},
    performance: { now: () => at }, setInterval: fn => { interval = fn; return 1; },
    clearInterval: () => { interval = null; }, ms: () => 1000, MS_PER_SECOND: 1000, moving: () => true,
    put: (el, key) => { el.textContent = key; }, say: key => key, RULES: rules,
    bindReadingSheet, giveBack: el => el.focus(), onFamilyMainAction() {},
    NOTICE: '.notice', SIGNAL_LOG: '.signal-log', STEM: '.stem', TIMER: '.timer', A_HREF: 'a[href]',
    params: new URLSearchParams(), PARAM: { notice: 'notice' }, set: element('#d-set'),
    D_SET: '#d-set', world: { dataset: { state: 'question' } },
  });
  function $(selector) { return element(selector); }
  const run = code => runInContext(code, context);
  const features = ['quiz-rows', 'timer', 'question', 'dialogs', 'about', 'notice', 'leave-quiz'];
  const featureSources = features.map(feature => readFileSync(new URL('../../../src/apps/cloudballoon/features/' + feature + '.js', import.meta.url), 'utf8'));
  run([wrappedSelectionSource, ...featureSources].join('\n'));
  run("initializeQuizVisit({ areas: { A: ['one', 'two'] }, rows: ['A'] }); sitting = session.state; liveCard = qs[0]; runClock()");
  return { run, announcements, document, element, focus: () => focused,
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
  it('waits for the notice, the dialog and the hidden tab before resuming', () => {
    const p = page();
    p.advance(20000);
    p.run('openAbout()');
    p.corruptAnswer();
    p.run('closeDialog()');
    assert.deepEqual(p.announcements, []);
    p.document.hidden = true;
    p.document.visibilitychange();
    p.element('.notice .btn').click();
    assert.equal(p.focus(), '.stem');
    assert.equal(p.ticking(), false);
    p.advance(90000);
    p.document.hidden = false;
    p.document.visibilitychange();
    assert.equal(p.left(), 10000);
    assert.equal(p.ticking(), false);
    assert.deepEqual(p.announcements, []);
    p.advance(60000);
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
  it('a notice alone pauses a question and returns focus to it on Got it', () => {
    const p = page();
    p.advance(1000);
    p.corruptAnswer();
    p.advance(60000);
    p.tick();
    assert.equal(p.left(), 29000);
    p.element('.notice .btn').click();
    assert.equal(p.focus(), '.stem');
    assert.equal(p.left(), 29000);
    p.advance(1000);
    p.tick();
    assert.equal(p.left(), 28000);
  });
  it('a quiet storage line leaves the question clock running and the question focused', () => {
    const p = page();
    p.element('.stem').focus();
    p.refuseStorage();
    assert.equal(p.element('.storage-unavailable').hidden, false);
    assert.equal(p.element('.notice').hidden, true);
    assert.equal(p.focus(), '.stem');
    assert.equal(p.ticking(), true);
    p.advance(1000);
    p.tick();
    assert.equal(p.left(), 29000);
  });
  it('Got it on the home page focuses the first quiz', () => {
    const p = page();
    p.run('sitting = null');
    p.corruptAnswer();
    p.element('.notice .btn').click();
    assert.equal(p.focus(), 'first quiz');
  });
});
