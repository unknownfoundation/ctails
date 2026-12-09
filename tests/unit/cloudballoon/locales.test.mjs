// Translated quiz text, escaped source fields and missing words at the build and browser boundaries.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gapped, say } from '../../../src/cloudballoon/build/locales.mjs';
import { factLines } from '../../../src/cloudballoon/views/quiz/question-view.mjs';
import { escapeHtml as E } from '../../../scripts/build/escape.mjs';
import { renderQuestion as question } from '../../../src/cloudballoon/views/quiz/question.mjs';
import { REVIEW_QUESTIONS as QUESTIONS } from '../../../src/cloudballoon/build/read-catalogue.mjs';

describe('Balloon locale rendering', () => {
  it('uses the locale order when facts have individual labels', () => {
    const facts = [{ label: 'First', text: 'A&B' }, { label: 'Second', text: 'B' }];
    const choice = { id: 'a', text: 'choice', is_right: true, facts };
    const lines = factLines({ question: { choices: [choice] }, index: 0,
      say: key => { assert.equal(key, 'question.factLine'); return '{value} / {label}'; }, escape: E });
    assert.match(lines.replace(/<[^>]+>/g, ''), /A&amp;B \/ FirstB \/ Second/);
  });

  it('shows minutes and padded seconds in the order given by the timer word', () => {
    const timer = [new URL('../../../scripts/build/clock-figure.mjs', import.meta.url), new URL('../../../src/cloudballoon/views/quiz/timer-bar.js', import.meta.url)]
      .map(source => readFileSync(source, 'utf8').replace(/^export /gm, '')).join('\n');
    const context = { say(key, { minutes, seconds }) {
      assert.equal(key, 'timer.clock');
      return seconds + 's / ' + minutes + 'm';
    } };
    assert.equal(runInNewContext(timer + '\nclockFigure(125)', context), '05s / 2m');
  });

  it('keeps the entire bracketed copy from the locale, including its translated prefix', () => {
    assert.equal(gapped('A [texte à fournir: A & B] Z'), 'A <span class="gap">[texte à fournir: A &amp; B]</span> Z');
  });

  it('stops on a missing word and names the missing key', () => {
    assert.throws(() => say('question.absent'), /question\.absent/);
  });

  it('draws every correct choice in the locale list, preserving data-field markup', () => {
    const fixture = structuredClone(QUESTIONS[0]);
    for (const choice of fixture.choices) choice.is_right = true;
    const answer = question(fixture, 0).match(/<p class="static-answer"[^>]*>(.*?)<\/p>/s)[1];
    assert.ok(fixture.choices.length > 1);
    assert.match(answer, /data-label="answer\.list"/);
    assert.equal((answer.match(/data-field=/g) ?? []).length, fixture.choices.length);
    assert.equal(answer.replace(/<[^>]+>/g, ''), 'Answer: ' + fixture.choices.map(c => c.text).join(', '));
  });
});
