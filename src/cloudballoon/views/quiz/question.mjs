// The question card in static reading order, also used as the live card's shell.
import { E } from '../../../apps/cloudballoon/build/html.mjs';
import { L, T, say } from '../../build/locales.mjs';
import { fillMarkup, labelAttributes } from '../marked-words.mjs';
import { QUESTIONS, SERVICES } from '../../../apps/cloudballoon/build/content.mjs';
import { renderSourceLinks } from '../../../shared/views/sources/source-links.mjs';
import { questionView } from '../../../apps/cloudballoon/components/question/question-view.mjs';
import { choiceFace } from '../../../shared/views/controls/choice-face.mjs';
import { verdictHeading } from '../../../shared/views/controls/verdict-heading.mjs';
import { mastheadSmall } from '../masthead.mjs';

function progress(n, m) {
  const counter = { n, m }, score = { count: 0 };
  const fill = { counter: { label: 'question.counter', fill: counter }, mark: { label: 'question.mark' },
    score: { label: 'question.score', fill: score } };
  return '<span class="question-where"' + labelAttributes('question.progress', fill, E) + '>' +
    fillMarkup(T('question.progress'), {
      counter: '<span class="counter">' + T('question.counter', counter) + '</span>',
      mark: '<span class="question-dot" aria-hidden="true">' + T('question.mark') + '</span>',
      score: '<span class="question-right">' + T('question.score', score) + '</span>',
    }) + '</span>';
}

function answerLine(q, field) {
  const list = T('answer.list');
  const answers = q.choices.flatMap((choice, index) => {
    if (!choice.is_right) return [];
    const path = field + '.choices[' + index + '].text';
    return [{ source: { field: path }, html: '<span data-field="' + E(path) + '">' + E(choice.text) + '</span>' }];
  }).reduce((first, next) => {
    const fill = { first: first.source, next: next.source };
    return { source: { label: 'answer.list', fill }, html: '<span' + labelAttributes('answer.list', fill, E) + '>' +
      fillMarkup(list, { first: first.html, next: next.html }) + '</span>' };
  });
  const fill = { label: { label: 'choice.answer' }, answers: answers.source };
  return '<p class="static-answer"' + labelAttributes('answer.line', fill, E) + '>' +
    fillMarkup(T('answer.line'), { label: L('choice.answer'), answers: answers.html }) + '</p>';
}

// The first card supplies the live shell. The clock is hidden in static reading order.
function questionTimer() {
  return `<div class="timer" data-signal="none"><div class="timer-top" id="question-time">${L('timer.label', {}, 'span', ' class="timer-label"')}<span class="timer-fig"></span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span></div></div>`;
}

export function question(q, index) {
  const n = index + 1, field = q.field;
  const view = questionView({ question: q, order: q.choices.map(c => c.id), services: SERVICES, say, escape: E,
    field, staticReading: true, renderFace: choiceFace, render: renderSourceLinks });
  return `<li class="question" id="q${n}">
    <article class="card c-card" aria-labelledby="q${n}-stem">
      <div class="question-reading">
      ${mastheadSmall()}
      <p class="question-head" id="q${n}-progress">${progress(n, QUESTIONS.length)}</p>${index === 0 ? '\n      ' + questionTimer() : ''}
      <h2 class="stem" id="q${n}-stem" aria-describedby="q${n}-progress${index === 0 ? ' question-time' : ''}" tabindex="-1">${view.stem}</h2><p class="pick-count"${view.pickCount ? '' : ' hidden'}>${view.pickCount}</p>
      <div class="question-result" hidden>
        ${verdictHeading('right', L('verdict.right', {}, 'b'))}
        ${verdictHeading('wrong', L('verdict.notThis', {}, 'b'))}
        ${verdictHeading('late', L('verdict.lateLine', {}, 'b'))}
      </div>
      <ul class="choices">${view.choices}</ul>
      <details class="answer" open><summary class="btn btn-quiet">${L('question.answer')}</summary>
        ${answerLine(q, field)}
      </details>
      </div>
      <div class="question-actions family-sheet-actions">
        <button type="button" class="btn confirm-two" aria-disabled="true" disabled hidden>${L('common.confirm')}</button>
        <button type="button" class="btn next" disabled hidden>${L('question.next')}</button>
      </div>
    </article></li>`;
}
