// The specimen carries the state of each supplied example, not a second quiz or game rule.
import { renderWord } from './locales.mjs';
import { SAMPLES } from './content.mjs';
import { findSampleService } from './sample-selection.mjs';

const REST = 'rest';
const PICKED = 'picked';
const RIGHT = 'right';
const WRONG = 'wrong';
const ANSWER = 'answer';
const LOCKED = 'locked';
const PRESSED = [PICKED, RIGHT, WRONG];
const JUDGED = [RIGHT, WRONG, ANSWER, LOCKED];
const PICK = 2;

function prepareChoice(hasSeats, serviceId, { state = REST, extra = '', pickNote = renderWord('choice.picked') } = {}) {
  const sample = findSampleService(serviceId);
  const note = { [PICKED]: { words: pickNote },
    [RIGHT]: hasSeats && { words: renderWord('choice.yourPick'), mark: 'yes' },
    [WRONG]: hasSeats && { words: renderWord('choice.yourPick'), mark: 'no' },
    [ANSWER]: hasSeats && { words: renderWord('choice.answer'), mark: 'yes' } }[state] || null;
  return { sample, state, extra, note, isPressed: PRESSED.includes(state), isUnavailable: JUDGED.includes(state) };
}

export function prepareChoiceGallery(hasSeats) {
  const choose = (serviceId, options) => prepareChoice(hasSeats, serviceId, options);
  const captioned = (caption, serviceId, options) => [caption, choose(serviceId, options)];
  const each = [captioned(renderWord('choice.rest'), 'ebs'), captioned(renderWord('choice.hover'), 'efs', { extra: 'is-hover' }),
    captioned(renderWord('choice.press'), 's3', { extra: 'is-down' }), captioned(renderWord('choice.focus'), 's3', { extra: 'is-focus' }),
    ...(hasSeats ? [captioned(renderWord('choice.pickedState'), 'efs', { state: PICKED })] : []),
    captioned(renderWord('choice.right'), 'ebs', { state: RIGHT }), captioned(renderWord('choice.wrong'), 'efs', { state: WRONG }),
    captioned(renderWord(hasSeats ? 'choice.answerShownForest' : 'choice.answerShownBalloon'), 'ebs', { state: ANSWER }),
    captioned(renderWord('choice.locked'), 's3', { state: LOCKED })];
  const question = SAMPLES.question;
  const stem = findSampleService('ebs').uses[0];
  const pickOrder = count => renderWord('choice.order', { n: count, m: PICK });
  const pickedCount = count => renderWord('question.picked', { n: count, m: PICK });
  return { each, stem, question,
    one: { choices: [choose('ebs'), choose('efs', { state: hasSeats ? PICKED : REST }), choose('s3')],
      rule: renderWord(hasSeats ? 'choice.pickOneConfirm' : 'choice.pickOne'), canConfirm: hasSeats },
    judged: { choices: [choose('ebs', { state: ANSWER }), choose('efs', { state: WRONG }),
      choose('s3', { state: LOCKED }), choose('fsx', { state: LOCKED })] },
    partial: { count: pickedCount(1), canConfirm: false, choices: [choose('ebs'),
      choose('efs', { state: PICKED, pickNote: pickOrder(1) }), choose('s3'), choose('fsx')] },
    complete: { count: pickedCount(PICK), canConfirm: true, choices: [choose('ebs'),
      choose('efs', { state: PICKED, pickNote: pickOrder(1) }), choose('s3'), choose('fsx', { state: PICKED, pickNote: pickOrder(PICK) })] } };
}
