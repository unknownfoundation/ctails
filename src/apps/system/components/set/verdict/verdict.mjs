// Each product shows a right and a wrong verdict, with the explanation and the way back.
import { E } from '../../../build/html.mjs';
import { choiceFace } from '../../../../../family/components/choice/choice-face.mjs';
import { verdictHeading } from '../../../../../family/components/choice/verdict-heading.mjs';
import { T } from '../../../build/locales.mjs';
import { sampleRef, SAMPLES, service } from '../../../build/content.mjs';
import { yes, no } from '../../sheet/marks/marks.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';
import { awsLink, quote, cardLink } from '../../base/service/service.mjs';

const ANSWER = 'ebs';
const PICK = 'efs';
const PICKED_RIGHT = 'right';
const PICKED_WRONG = 'wrong';

const back = (s) => `<p class="back">${cardLink(s)}${awsLink()}</p>`;

const quizWord = key => T('@cloudballoon:' + key);

function judgedChoice(sample, state, sources) {
  const text = `<span data-editorial="${sampleRef(sample, 'name')}">${E(sample.name)}</span>`;
  const picked = state !== 'answer';
  const spokenVerdict = quizWord(state === PICKED_WRONG ? 'verdict.wrong' : 'verdict.right');
  return `<li><button type="button" class="choice" role="radio" aria-checked="${picked}" aria-disabled="true" data-state="${state}">${choiceFace({ text })}<span class="vh">${spokenVerdict}</span></button>
    <p data-editorial="${sampleRef(sample, 'line')}">${E(sample.line)}</p>${sources}</li>`;
}

function balloonVerdicts(p) {
  const answer = service(ANSWER), pick = service(PICK);
  const specimen = (state, rows) => {
    const heading = verdictHeading(state, `<b>${quizWord(state === PICKED_RIGHT ? 'verdict.right' : 'verdict.notThis')}</b>`);
    const choices = rows.map(([sample, mark]) => judgedChoice(sample, mark, sample === answer ? back(answer) : '')).join('');
    return `<div class="c-card is-${state}"><div class="question-result">${heading}</div>
      <ul class="choices" role="radiogroup">${choices}</ul>
      <button class="btn btn-wide" type="button"><span>${T(`verdict.next.${p.id}`)}</span></button></div>`;
  };
  return fig(T('verdict.wrong'), specimen(PICKED_WRONG, [[answer, 'answer'], [pick, PICKED_WRONG]])) +
    fig(T('verdict.right'), specimen(PICKED_RIGHT, [[answer, PICKED_RIGHT]]));
}

function verdicts(p, { seats }) {
  if (!seats) return balloonVerdicts(p);
  const a = service(ANSWER), w = service(PICK);
  const wrong = `<div class="verdict"><p class="verdict-line verdict-said"><span class="verdict-label">${T('verdict.youSaid')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(w, 'name')}">${E(w.name)}</span>${no()}</span><span class="stamp" data-enter>${T('verdict.notThis')}</span></p>
  <p class="verdict-line verdict-answer"><span class="verdict-label">${T('verdict.answer')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(a, 'name')}">${E(a.name)}</span>${yes()}</span></p>
  <p class="verdict-why"><b data-editorial="${sampleRef(a, 'name')}">${E(a.name)}</b><span data-editorial="${sampleRef(a, 'line')}">${E(a.line)}</span></p><p class="verdict-why"><b data-editorial="${sampleRef(w, 'name')}">${T('verdict.yourPick', { name: E(w.name) })}</b><span data-editorial="${sampleRef(w, 'line')}">${E(w.line)}</span></p>
  ${seats ? `${quote()}
  ` : ''}${back(a)}</div>`;
  const right = `<div class="verdict"><p class="verdict-line verdict-answer"><span class="verdict-label">${T('verdict.youSaid')}</span><span class="verdict-what"><span class="verdict-name" data-editorial="${sampleRef(a, 'name')}">${E(a.name)}</span>${yes()}</span><span class="stamp">${T('verdict.right')}</span></p>
  <p class="verdict-why"><b data-editorial="${sampleRef(a, 'name')}">${E(a.name)}</b><span data-editorial="${sampleRef(a, 'line')}">${E(a.line)}</span></p>${back(a)}</div>`;
  return `
    ${fig(T('verdict.wrong'), `<div class="c-card">${wrong}<button class="btn btn-wide" type="button"><span>${T(`verdict.next.${p.id}`)}</span></button></div>`)}${fig(T('verdict.right'), `<div class="c-card">${right}</div>`)}`;
}

const counter = () => fig(T('counter.caption'), `<div class="c-card"><p class="counter">${T('counter.question', { n: SAMPLES.question.at, m: SAMPLES.question.of })}</p></div>`);

export { verdicts, counter };
