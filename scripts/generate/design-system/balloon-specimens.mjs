// Fix quiz readings and outcomes in the same card and report the quiz renders.
import { renderQuestion } from '../../../src/cloudballoon/views/quiz/question.mjs';
import { endReport } from '../../../src/cloudballoon/views/quiz/end-report.mjs';
import { dialogs } from '../../../src/cloudballoon/views/dialogs.mjs';
import { QUESTION_POOL as pool, REVIEW_CASES_BY_STATE as reviewCases, SERVICES_BY_CARD_KEY as SERVICES } from '../../../src/cloudballoon/build/read-catalogue.mjs';
import { drawing } from '../../../src/cloudballoon/build/drawings.mjs';
import { evidence } from '../../../src/cloudballoon/managers/session/evidence.mjs';
import { escapeHtml as E } from '../../build/escape.mjs';
import { say } from '../../../src/cloudballoon/build/locales.mjs';
import { questionView } from '../../../src/cloudballoon/views/quiz/question-view.mjs';
import { SECONDS_PER_MINUTE } from '../../build/clock-figure.mjs';
import { QUIZ_RULES } from '../../../src/cloudballoon/build/quiz-rules.mjs';
import { choiceFace } from '../../../src/shared/views/controls/choice-face.mjs';
import { QUIZ_VERDICT_GLYPHS } from '../../../src/shared/views/controls/verdict-heading.mjs';
import { renderSourceLinks } from '../../../src/shared/views/sources/source-links.mjs';
import { ACTION_FLOOR, buttons, states, target } from './family-specimens.mjs';

const choiceStates = [...buttons, 'picked', 'pick-two'];
const verdicts = ['right', 'wrong', 'late'];
const readings = ['clock', 'clock-warning', 'clock-final', 'clock-expired'];
const finishes = ['report', 'summit', 'finish-hover', 'finish-pressed', 'finish-focus', 'finish-disabled'];
const WARNING_SIGNAL = '30';
const WINDOW_HEIGHT = 420;
const CARD_HEIGHT = { 1440: 650, 360: 740 };
const FINISH_ACTION_HEIGHT = 320;
const VERDICT_HEADING_FLOOR = 24;
const choiceSelector = '.choice';
const sprite = drawing('sprite', { choiceSigns: QUIZ_VERDICT_GLYPHS });
const sample = name => {
  const { area, id } = reviewCases[name];
  return pool.parts[area].questions.find(item => item.id === id);
};

function clockPatches(state) {
  const duration = QUIZ_RULES.time.chosen;
  const signals = QUIZ_RULES.signals.filter(signal => signal.at < duration).toSorted((a, b) => b.at - a.at);
  const signal = state === 'clock-warning' ? signals.find(({ signal }) => signal === WARNING_SIGNAL) : state === 'clock-final' ? signals.at(-1) : null;
  const expired = state === 'clock-expired';
  const seconds = expired ? 0 : signal?.at ?? duration;
  return [
    { selector: '.timer', attrs: { 'data-signal': expired ? 'up' : signal?.signal ?? 'none', style: `--left:${seconds / duration}` } },
    { selector: '.timer-fig', text: say('timer.clock', {
      minutes: Math.floor(seconds / SECONDS_PER_MINUTE), seconds: String(seconds % SECONDS_PER_MINUTE).padStart(2, '0'),
    }) },
  ];
}

function shell(markup, state) {
  return `${sprite}<div class="world" data-state="${state}"><main id="round">${markup}</main></div>`;
}

function verdictPatches(record, picks) {
  const paints = { 'picked-right': 'right', 'picked-wrong': 'wrong', 'omitted-right': 'answer' };
  return evidence(record, picks).choices.map(({ mark }, index) => {
    const choice = record.choices[index];
    const selector = `button[data-choice="${choice.id}"]`;
    return { selector, attrs: { 'data-state': paints[mark] ?? 'locked', 'aria-disabled': 'true', 'aria-checked': String(picks.includes(choice.id)) } };
  });
}

function questionSpecimen(state) {
  const record = sample(['pick-two', 'picked', 'disabled'].includes(state) ? 'picktwo' : 'evidence');
  const order = record.choices.map(choice => choice.id);
  const judged = verdicts.includes(state);
  const right = record.choices.filter(choice => choice.is_right).map(choice => choice.id);
  const misses = record.choices.filter(choice => !choice.is_right).slice(0, right.length).map(choice => choice.id);
  const verdictPicks = !judged ? null : state === 'late' ? [] : state === 'right' ? right : misses;
  const view = questionView({ question: record, order, services: SERVICES, say, escape: E, renderFace: choiceFace,
    render: renderSourceLinks, verdict: judged ? { outcome: state, pickedIds: verdictPicks } : null });
  const selected = ['picked', 'disabled'].includes(state);
  const capped = state === 'disabled';
  const paired = view.groupRole === 'group';
  const required = record.choices.filter(choice => choice.is_right).length;
  const picks = selected ? order.slice(0, capped ? required : 1) : [];
  const unpicked = '.choice[aria-checked="false"]';
  const patches = [
    { selector: '.question', attrs: { class: 'question is-current' + (judged ? ` has-verdict is-${state}` : '') } },
    { selector: '.choices', attrs: { role: view.groupRole }, html: view.choices },
    { selector: '.answer', attrs: { open: judged ? '' : null } },
    ...clockPatches(state),
  ];
  if (judged) {
    patches.push(...verdictPatches(record, verdictPicks));
  } else if (selected) {
    picks.forEach(id => {
      const selector = `button[data-choice="${id}"]`;
      patches.push({ selector, attrs: { 'data-state': 'picked', 'aria-checked': 'true' } });
    });
    if (capped) patches.push({ selector: unpicked, attrs: { class: 'choice is-capped', disabled: '' } });
  }
  if (judged) patches.push({ selector: '.next', attrs: { disabled: null } }, { selector: '.timer', attrs: { hidden: '' } });
  if (paired) patches.push(
    { selector: '.confirm-two', attrs: { hidden: null, disabled: null, 'aria-disabled': String(!capped) } },
    { selector: '.confirm-two > span', text: capped ? say('common.confirm') : say('question.confirmWaiting', { n: required - picks.length }) },
  );
  const measure = judged ? target('.question-result .verdict-say', null, VERDICT_HEADING_FLOOR)
    : readings.includes(state) ? target('.timer-top', '--target', ACTION_FLOOR) : target(choiceSelector, '--target', ACTION_FLOOR);
  return {
    markup: shell(`<ol class="questions">${renderQuestion(record, 0)}</ol>`, judged && state !== 'right' ? 'wrong' : judged ? 'right' : 'question'),
    rootClass: 'js', full: true, width: 'both', height: CARD_HEIGHT, patches, measure,
    reveal: judged ? '.question-result, .next' : null,
    stateSelector: capped ? unpicked : buttons.includes(state) ? '.choices li:first-child .choice' : null,
  };
}

const balloonSpecimens = {
  'src/apps/cloudballoon/components/question/question.mjs': states([...choiceStates, ...verdicts, ...readings], questionSpecimen),
  'src/apps/cloudballoon/components/end-report/end-report.mjs': states(finishes, state => ({
    markup: shell(endReport(), state === 'summit' ? 'summit' : 'end'), rootClass: 'js', full: true,
    width: 'both', height: state.startsWith('finish-') ? FINISH_ACTION_HEIGHT : CARD_HEIGHT,
    lookAt: state.startsWith('finish-') ? '.end-ordinary .question-actions' : null,
    measure: target('.btn.again', '--target-large', ACTION_FLOOR),
    patches: [{ selector: '.end button', attrs: { disabled: null } },
      ...(state === 'summit' ? [{ selector: '#end', attrs: { 'aria-labelledby': 'summit-h' } }] : [])],
    stateSelector: state.startsWith('finish-') ? '.end-ordinary .btn.again' : null,
  })),
  'src/apps/cloudballoon/components/dialogs/dialogs.mjs': states(['leave-open', 'away-open'], state => ({
    markup: sprite + dialogs(), full: true, rootClass: 'js', width: 'both', height: WINDOW_HEIGHT,
    patches: [{ selector: '#d-about', attrs: { open: null } }],
    modal: state === 'leave-open' ? '#d-leave' : '#d-away', measure: target('dialog[open] .btn', '--target', ACTION_FLOOR),
  })),
};

export { balloonSpecimens };
