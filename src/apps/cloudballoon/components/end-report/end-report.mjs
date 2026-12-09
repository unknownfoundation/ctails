// Both report forms, using the review fixture for visitors without scripts.
import { renderSourceLinks } from '../../../../shared/views/sources/source-links.mjs';
import { L, say, counted } from '../../../../cloudballoon/build/locales.mjs';
import { E } from '../../build/html.mjs';
import { QUESTIONS, QUIZ, SERVICES } from '../../build/content.mjs';
import { RULES } from '../../../../cloudballoon/build/quiz-rules.mjs';
import { report, start, step } from '../../lib/quiz.mjs';
import { reportView } from './report-view.mjs';
import { HOME } from '../../../../cloudballoon/build/paths.mjs';
import { mastheadSmall } from '../../../../cloudballoon/views/masthead.mjs';

import { REVIEW } from '../../../../cloudballoon/build/config.mjs';

function example(misses) {
  const choiceOrders = Object.fromEntries(QUESTIONS.map(q => [q.id, q.choices.map(c => c.id)]));
  let { state } = start({ questions: QUESTIONS, scope: QUIZ.id, sittingId: 'reading', rules: RULES, signalAt: () => undefined, at: 0, choiceOrders });
  for (const [index, question] of QUESTIONS.entries()) {
    const tag = { id: question.id, sittingId: state.sittingId, round: state.round, at: 0 };
    const picks = question.choices.filter(c => c.is_right);
    if (misses.includes(index)) picks[0] = question.choices.find(c => !c.is_right);
    for (const choice of picks) state = step(state, { ...tag, type: 'pick', choice: choice.id }).state;
    if (picks.length > 1) state = step(state, { ...tag, type: 'confirm' }).state;
    state = step(state, { ...tag, type: 'next' }).state;
  }
  const result = report(state);
  return { ...result, ...reportView({ result, questions: QUESTIONS, services: SERVICES, say, render: renderSourceLinks, escape: E }) };
}
const ordinary = example(REVIEW.misses);
const endReport = () => `    <section class="screen end" id="end" aria-labelledby="end-h">
      <div class="card c-card end-card">
        ${mastheadSmall()}
        <div class="end-ordinary">
          <h2 class="verdict-h" id="end-h" tabindex="-1">${counted('end.right', ordinary.right, 'e-up')} ${counted('end.review', QUESTIONS.length - ordinary.right, 'e-miss')}</h2>
          ${L('end.missed', {}, 'h3', ' class="sub-h"')}
          <ol class="missed">
            ${ordinary.missed}
          </ol>
          <div class="question-actions family-sheet-foot">
            <div class="family-sheet-actions">
              <button type="button" class="btn btn-quiet retry" disabled>${L('end.retry')}</button>
              <button type="button" class="btn again" data-family-main disabled>${L('end.again')}</button>
            </div>
          </div>
        </div>
        <div class="end-summit">
          <h2 class="verdict-h" id="summit-h" tabindex="-1">${counted('end.right', QUESTIONS.length, 'e-up')} ${L('end.none')}</h2>
          <div class="question-actions family-sheet-actions">
            <a class="btn btn-quiet other-quizzes" href="${HOME}"><span>${L('end.other')}</span></a>
            <button type="button" class="btn again" data-family-main disabled>${L('end.again')}</button>
          </div>
        </div>
      </div>
    </section>`;

export { endReport };
