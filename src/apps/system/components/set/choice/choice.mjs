// A choice of an answer in each state, and the question's card in its four moments: one pick, four judged, pick two
// with one picked, pick two with both. Cloud Balloon heads its card with the counter and judges one pick on the tap;
// Cloud Forest heads it with the asker and has every pick confirmed.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { prepareChoiceGallery } from '../../../build/choice-specimens.mjs';
import { renderYesMark, renderNoMark, renderSign } from '../../sheet/marks/marks.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';
import { renderServiceSpecimen } from '../../base/service/service.mjs';

const KIND = 'when';

function renderSampleChoice(hasSeats, { sample, state, extra, note, isPressed, isUnavailable }) {
  const mark = note?.mark === 'yes' ? ' ' + renderYesMark() : note?.mark === 'no' ? ' ' + renderNoMark() : '';
  const noteMarkup = note ? `<span class="choice-note">${note.words}${mark}</span>` : '';
  const disabled = isUnavailable ? ' aria-disabled="true"' : '';
  return `<button class="choice${extra ? ' ' + extra : ''}" type="button" data-state="${state}" aria-pressed="${isPressed}"${disabled}><span class="choice-face">${hasSeats ? renderServiceSpecimen(sample, false, 'small') : ''}<span class="choice-text" data-editorial="${sampleRef(sample, 'name')}">${escapeHtmlValue(sample.name)}</span>${noteMarkup}</span></button>`;
}

// the card's head: Cloud Balloon's counter, or Cloud Forest's "{name}'s question"; then the kind's shape and its words
function renderQuestionHeading(hasSeats, at) {
  const question = SAMPLES.question;
  const who = hasSeats ? `<span class="asker" data-editorial="samples.json#asker.name">${renderWord('choice.asker', { name: escapeHtmlValue(SAMPLES.asker.name) })}</span>` : `<span class="counter">${renderWord('counter.question', { n: at, m: question.of })}</span>`;
  return `<p class="card-head">${who} <span class="svc">${renderSign(KIND)}${renderWord('kind.' + KIND)}</span></p>`;
}

function renderChoices(_product, { seats: hasSeats }) {
  const { each, stem, question, one, judged, partial, complete } = prepareChoiceGallery(hasSeats);
  const renderChoice = choice => renderSampleChoice(hasSeats, choice);
  const renderChoiceList = choices => `<ul class="choices">${choices.map(choice => `<li>${renderChoice(choice)}</li>`).join('')}</ul>`;
  const renderConfirmButton = (attributes = '') => `<button class="btn btn-wide" type="button"${attributes}><span>${renderWord('common.confirm')}</span></button>`;
  const renderPickedCount = count => `<p class="rule-line" role="status">${renderWord('choice.pickTwo')} <span class="count">${count}</span></p>`;
  const renderStateGallery = () => `<div class="c-card">${renderFigure(renderWord('choice.each'), `<ul class="choices">${each.map(([caption, choice]) => `<li>${renderFigure(caption, renderChoice(choice))}</li>`).join('')}</ul>`)}</div>`;
  const renderOnePick = () => `<div class="c-card">${renderQuestionHeading(hasSeats, question.at)}<p class="stem" data-editorial="samples.json#services.ebs.uses[0]">${escapeHtmlValue(stem)}</p><p class="rule-line">${one.rule}</p>${renderChoiceList(one.choices)}${one.canConfirm ? renderConfirmButton() : `<p class="soft">${renderWord('choice.onTap')}</p>`}</div>`;
  const renderJudged = () => `<div class="c-card">${renderQuestionHeading(hasSeats, question.at)}<p class="stem" data-editorial="samples.json#services.ebs.uses[0]">${escapeHtmlValue(stem)}</p><p class="rule-line">${renderWord('choice.withVerdict')}</p>${renderChoiceList(judged.choices)}</div>`;
  const renderPair = (scenario, showStem) => `<div class="c-card">${renderQuestionHeading(hasSeats, question.next)}${showStem ? `<p class="stem">${renderWord(SAMPLES.pickTwo.stem)}</p>` : ''}${renderPickedCount(scenario.count)}${renderChoiceList(scenario.choices)}${renderConfirmButton(scenario.canConfirm ? '' : ' aria-disabled="true"')}</div>`;
  return `${renderStateGallery()}
    ${renderOnePick()}
    ${renderJudged()}
    ${renderPair(partial, true)}
    ${renderPair(complete, false)}`;
}

export { renderChoices };
