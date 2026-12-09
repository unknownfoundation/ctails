// Translated quiz text, escaped source fields and missing words at the build and browser boundaries.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gapped, say } from '../../../src/cloudballoon/build/locales.mjs';
import { factLines } from '../../../src/apps/cloudballoon/components/question/question-view.mjs';
import { E } from '../../../src/apps/cloudballoon/build/html.mjs';
import { question } from '../../../src/cloudballoon/views/quiz/question.mjs';
import { QUESTIONS } from '../../../src/apps/cloudballoon/build/content.mjs';

describe('Balloon locale rendering', () => {
  it('uses the locale order when facts have individual labels', () => {
    const facts = [{ label: 'First', text: 'A&B' }, { label: 'Second', text: 'B' }];
    const choice = { id: 'a', text: 'choice', is_right: true, facts };
    const lines = factLines({ question: { choices: [choice] }, index: 0,
      say: key => { assert.equal(key, 'question.factLine'); return '{value} / {label}'; }, escape: E });
    assert.match(lines.replace(/<[^>]+>/g, ''), /A&amp;B \/ FirstB \/ Second/);
  });

  it('shows minutes and padded seconds in the order given by the timer word', () => {
    const timer = readFileSync(resolveSourceUrl('src/apps/cloudballoon/features/timer.js'), 'utf8');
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
