// The timer's bar in its moments (content/samples.json, a card of moments at a time): running, at each signal, its
// still form, time up and, in Cloud Forest, paused; each with its caption and the line a screen reader hears.
import { prepareTimerSpecimens } from '../../../build/timer-specimens.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';

const GLYPH = '<span class="timer-glyph" aria-hidden="true"><i></i><i></i></span>';

function renderTimer({ moment: t, narration: say, words, isPaused, figure }) {
  return `<div class="timer${t.still ? ' is-still' : ''}" data-signal="${t.signal}" style="--left:${t.left}"><div class="timer-top"><span>${isPaused ? GLYPH : ''}${words}</span><span class="timer-fig">${figure}</span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span><span class="pips"><i></i><i></i><i></i></span></div>${say ? `<p class="timer-say" role="status">${say}</p>` : ''}</div>`;
}

const renderTimers = (p, { seats }) => prepareTimerSpecimens(p, seats).map((card) => `
    <div class="c-card">${card.map((t) => renderFigure(t.caption, renderTimer(t))).join('')}</div>`).join('');

export { renderTimers };
