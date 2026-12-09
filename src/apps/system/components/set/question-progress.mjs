// The caption follows the same sample question as the quiz controls.
import { renderWord } from '../../build/locales.mjs';
import { SAMPLES } from '../../build/content.mjs';
import { renderFigure } from '../sheet/dresses/dresses.mjs';

export const renderQuestionProgress = () => renderFigure(renderWord('counter.caption'), `<div class="c-card"><p class="counter">${renderWord('counter.question', { n: SAMPLES.question.at, m: SAMPLES.question.of })}</p></div>`);
