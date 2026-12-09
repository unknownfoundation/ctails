// The words quote these product rule figures and duration tokens together.
import { renderWord } from './locales.mjs';
import { readTokenMilliseconds, readTokenSeconds } from './tokens.mjs';
import { balloonQuizRules, forestSiteSettings } from './config.mjs';

const PULSE = '--pulse';
const PLUS = '--d-2';
// the figures and names a part's lead quotes: the plus turning, the attribute a row's button carries, the animals'
// file, the answer's time and its signals, the pulse of the last seconds
const forestTimer = forestSiteSettings.timer;
const SECONDS_PER_MINUTE = 60;
const renderTimeChoice = seconds => renderWord('@cloudballoon:setup.minutes', { n: seconds / SECONDS_PER_MINUTE });
const [shortTime, mediumTime, longTime] = balloonQuizRules.time.choices.map(renderTimeChoice);
const [firstSignal, middleSignal, lastSignal] = balloonQuizRules.signals.map(signal => signal.at).reverse();
export const LEAD_FIGURES = { plus: readTokenMilliseconds(PLUS), expanded: `<code>${renderWord('technical.expanded')}</code>`,
  shortTime, mediumTime, longTime, startTime: renderTimeChoice(balloonQuizRules.time.chosen), firstSignal, middleSignal, lastSignal,
  time: forestTimer.chosen, warning: forestTimer.signals[0], final: forestTimer.lastTicks[0], pulse: readTokenSeconds(PULSE) };
