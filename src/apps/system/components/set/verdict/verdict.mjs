// Each product shows a right and a wrong verdict, with the explanation and the way back.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { choiceFace } from '../../../../../shared/views/controls/choice-face.mjs';
import { renderVerdictHeading } from '../../../../../shared/views/controls/verdict-heading.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { sampleRef } from '../../../build/content.mjs';
import { PICKED_RIGHT, PICKED_WRONG, prepareVerdictSpecimens } from '../../../build/verdict-specimens.mjs';
import { renderYesMark, renderNoMark } from '../../sheet/marks/marks.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';
import { renderAwsPageLink, renderCardLink } from '../../base/source-link/source-link.mjs';
import { renderQuotedLine } from '../../base/quotation/quotation.mjs';

const renderVerdictSources = (serviceSample) => `<p class="back">${renderCardLink(serviceSample)}${renderAwsPageLink()}</p>`;

const readQuizWord = key => renderWord('@cloudballoon:' + key);

function renderJudgedChoice(sample, state, sources) {
  const text = `<span data-editorial="${sampleRef(sample, 'name')}">${escapeHtmlValue(sample.name)}</span>`;
  const isPicked = state !== 'answer';
  const spokenVerdict = readQuizWord(state === PICKED_WRONG ? 'verdict.wrong' : 'verdict.right');
  return `<li><button type="button" class="choice" role="radio" aria-checked="${isPicked}" aria-disabled="true" data-state="${state}">${choiceFace({ text })}<span class="vh">${spokenVerdict}</span></button>
    <p data-editorial="${sampleRef(sample, 'line')}">${escapeHtmlValue(sample.line)}</p>${sources}</li>`;
}

function renderBalloonVerdicts(product, { answer, balloon }) {
  const renderVerdictSpecimen = (state, rows) => {
    const heading = renderVerdictHeading(state, `<b>${readQuizWord(state === PICKED_RIGHT ? 'verdict.right' : 'verdict.notThis')}</b>`);
    const choices = rows.map(([sample, mark]) => renderJudgedChoice(sample, mark, sample === answer ? renderVerdictSources(answer) : '')).join('');
    return `<div class="c-card is-${state}"><div class="question-result">${heading}</div>
      <ul class="choices" role="radiogroup">${choices}</ul>
      <button class="btn btn-wide" type="button"><span>${renderWord(`verdict.next.${product.id}`)}</span></button></div>`;
  };
  return renderFigure(renderWord('verdict.wrong'), renderVerdictSpecimen(PICKED_WRONG, balloon.wrong)) +
    renderFigure(renderWord('verdict.right'), renderVerdictSpecimen(PICKED_RIGHT, balloon.right));
}

const renderAnswerExplanation = answer => `<p class="verdict-why"><b data-editorial="${sampleRef(answer, 'name')}">${escapeHtmlValue(answer.name)}</b><span data-editorial="${sampleRef(answer, 'line')}">${escapeHtmlValue(answer.line)}</span></p>`;

function renderForestVerdicts(product, { answer: rightAnswer, pick: wrongPick }) {
  const wrong = `<div class="verdict"><p class="verdict-line verdict-said"><span class="verdict-label">${renderWord('verdict.youSaid')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(wrongPick, 'name')}">${escapeHtmlValue(wrongPick.name)}</span>${renderNoMark()}</span><span class="stamp" data-enter>${renderWord('verdict.notThis')}</span></p>
  <p class="verdict-line verdict-answer"><span class="verdict-label">${renderWord('verdict.answer')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(rightAnswer, 'name')}">${escapeHtmlValue(rightAnswer.name)}</span>${renderYesMark()}</span></p>
  ${renderAnswerExplanation(rightAnswer)}<p class="verdict-why"><b data-editorial="${sampleRef(wrongPick, 'name')}">${renderWord('verdict.yourPick', { name: escapeHtmlValue(wrongPick.name) })}</b><span data-editorial="${sampleRef(wrongPick, 'line')}">${escapeHtmlValue(wrongPick.line)}</span></p>
  ${renderQuotedLine()}
  ${renderVerdictSources(rightAnswer)}</div>`;
  const right = `<div class="verdict"><p class="verdict-line verdict-answer"><span class="verdict-label">${renderWord('verdict.youSaid')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(rightAnswer, 'name')}">${escapeHtmlValue(rightAnswer.name)}</span>${renderYesMark()}</span><span class="stamp">${renderWord('verdict.right')}</span></p>
  ${renderAnswerExplanation(rightAnswer)}${renderVerdictSources(rightAnswer)}</div>`;
  return `
    ${renderFigure(renderWord('verdict.wrong'), `<div class="c-card">${wrong}<button class="btn btn-wide" type="button"><span>${renderWord(`verdict.next.${product.id}`)}</span></button></div>`)}${renderFigure(renderWord('verdict.right'), `<div class="c-card">${right}</div>`)}`;
}

function renderVerdicts(product, { seats: hasSeats }) {
  const example = prepareVerdictSpecimens();
  return hasSeats ? renderForestVerdicts(product, example) : renderBalloonVerdicts(product, example);
}

export { renderVerdicts };
