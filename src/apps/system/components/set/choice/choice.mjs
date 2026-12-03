// A choice of an answer in each state, and the question's card in its four moments: one pick, four judged, pick two
// with one picked, pick two with both. Cloud Balloon heads its card with the counter and judges one pick on the tap;
// Cloud Forest heads it with the asker and has every pick confirmed.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { sampleRef, SAMPLES, service } from '../../../build/content.mjs';
import { yes, no, sign } from '../../sheet/marks/marks.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';
import { svc } from '../../base/service/service.mjs';

const REST = 'rest';
const PICKED = 'picked';
const RIGHT = 'right';
const WRONG = 'wrong';
const ANSWER = 'answer';
const LOCKED = 'locked';
const PRESSED = [PICKED, RIGHT, WRONG];
const JUDGED = [RIGHT, WRONG, ANSWER, LOCKED];
const KIND = 'when';
const PICK = 2;       // pick two

function sampleChoice(seats, { serviceId, state = REST, extra = '', pickNote = T('choice.picked') }) {
  const sample = service(serviceId);
  const note = { [PICKED]: `<span class="choice-note">${pickNote}</span>`, [RIGHT]: seats && `<span class="choice-note">${T('choice.yourPick')} ${yes()}</span>`,
    [WRONG]: seats && `<span class="choice-note">${T('choice.yourPick')} ${no()}</span>`, [ANSWER]: seats && `<span class="choice-note">${T('choice.answer')} ${yes()}</span>` }[state] || '';
  const disabled = JUDGED.includes(state) ? ' aria-disabled="true"' : '';
  return `<button class="choice${extra ? ' ' + extra : ''}" type="button" data-state="${state}" aria-pressed="${PRESSED.includes(state)}"${disabled}><span class="choice-face">${seats ? svc(sample, false, 'small') : ''}<span class="choice-text" data-editorial="${sampleRef(sample, 'name')}">${E(sample.name)}</span>${note}</span></button>`;
}
const order = (n) => T('choice.order', { n, m: PICK });

// the card's head: Cloud Balloon's counter, or Cloud Forest's "{name}'s question"; then the kind's shape and its words
function head(seats, at) {
  const q = SAMPLES.question;
  const who = seats ? `<span class="asker" data-editorial="samples.json#asker.name">${T('choice.asker', { name: E(SAMPLES.asker.name) })}</span>` : `<span class="counter">${T('counter.question', { n: at, m: q.of })}</span>`;
  return `<p class="card-head">${who} <span class="svc">${sign(KIND)}${T('kind.' + KIND)}</span></p>`;
}

function choices(_product, { seats }) {
  const choice = (serviceId, options = {}) => sampleChoice(seats, { serviceId, ...options });
  const q = SAMPLES.question, stem = E(service('ebs').uses[0]);
  const each = [[T('choice.rest'), choice('ebs')], [T('choice.hover'), choice('efs', { extra: 'is-hover' })], [T('choice.press'), choice('s3', { extra: 'is-down' })], [T('choice.focus'), choice('s3', { extra: 'is-focus' })],
    ...(seats ? [[T('choice.pickedState'), choice('efs', { state: PICKED })]] : []),
    [T('choice.right'), choice('ebs', { state: RIGHT })], [T('choice.wrong'), choice('efs', { state: WRONG })], [T(seats ? 'choice.answerShownForest' : 'choice.answerShownBalloon'), choice('ebs', { state: ANSWER })], [T('choice.locked'), choice('s3', { state: LOCKED })]];
  const confirm = (attrs = '') => `<button class="btn btn-wide" type="button"${attrs}><span>${T('common.confirm')}</span></button>`;
  const picked = (n) => `<p class="rule-line" role="status">${T('choice.pickTwo')} <span class="count">${T('question.picked', { n, m: PICK })}</span></p>`;
  return `<div class="c-card">${fig(T('choice.each'), `<ul class="choices">${each.map(([c, h]) => `<li>${fig(c, h)}</li>`).join('')}</ul>`)}</div>
    <div class="c-card">${head(seats, q.at)}<p class="stem" data-editorial="samples.json#services.ebs.uses[0]">${stem}</p><p class="rule-line">${T(seats ? 'choice.pickOneConfirm' : 'choice.pickOne')}</p><ul class="choices"><li>${choice('ebs')}</li><li>${choice('efs', { state: seats ? PICKED : REST })}</li><li>${choice('s3')}</li></ul>${seats ? confirm() : `<p class="soft">${T('choice.onTap')}</p>`}</div>
    <div class="c-card">${head(seats, q.at)}<p class="stem" data-editorial="samples.json#services.ebs.uses[0]">${stem}</p><p class="rule-line">${T('choice.withVerdict')}</p><ul class="choices"><li>${choice('ebs', { state: ANSWER })}</li><li>${choice('efs', { state: WRONG })}</li><li>${choice('s3', { state: LOCKED })}</li><li>${choice('fsx', { state: LOCKED })}</li></ul></div>
    <div class="c-card">${head(seats, q.next)}<p class="stem">${T(SAMPLES.pickTwo.stem)}</p>${picked(1)}<ul class="choices"><li>${choice('ebs')}</li><li>${choice('efs', { state: PICKED, pickNote: order(1) })}</li><li>${choice('s3')}</li><li>${choice('fsx')}</li></ul>${confirm(' aria-disabled="true"')}</div>
    <div class="c-card">${head(seats, q.next)}${picked(PICK)}<ul class="choices"><li>${choice('ebs')}</li><li>${choice('efs', { state: PICKED, pickNote: order(1) })}</li><li>${choice('s3')}</li><li>${choice('fsx', { state: PICKED, pickNote: order(PICK) })}</li></ul>${confirm()}</div>`;
}

export { choices };
