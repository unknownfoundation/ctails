// The timer's bar in its moments (content/samples.json, a card of moments at a time): running, at each signal, its
// still form, time up and, in Cloud Forest, paused; each with its caption and the line a screen reader hears.
import { T } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';

const PAUSED = 'paused';
const GLYPH = '<span class="timer-glyph" aria-hidden="true"><i></i><i></i></span>';

// the words of a moment: its caption and its line, by the moment's state; Cloud Forest's own where it has them
const seconds = (t) => T('timer.seconds', { n: t.seconds }, t.seconds);
const CAPTION = {
  running: () => T('timer.running'),
  ten: (t) => seconds(t),
  half: (t) => seconds(t),
  pulse: (t) => T('timer.pulse', { seconds: seconds(t) }),
  still: (t) => T('timer.stillForm', { seconds: seconds(t) }),
  up: (t, seats) => T(seats ? 'timer.upNoAnswer' : 'verdict.late'),
  paused: () => T('timer.pausedHold'),
};
const left = t => T('timer.secondsLeft', { n: t.seconds }, t.seconds);
const SAY = {
  running: () => '',
  ten: left, half: left, pulse: left, still: left,
  up: (t, seats) => T(seats ? 'timer.upSaid' : 'verdict.late'),
  paused: () => T('timer.paused'),
};

function timer(t, seats) {
  const [minutes, seconds] = t.figure.split(':');
  const say = SAY[t.state](t, seats);
  const words = T(seats ? 'timer.toAnswer' : 'timer.left');
  return `<div class="timer${t.still ? ' is-still' : ''}" data-signal="${t.signal}" style="--left:${t.left}"><div class="timer-top"><span>${t.signal === PAUSED ? GLYPH : ''}${words}</span><span class="timer-fig">${T('timer.clock', { minutes, seconds })}</span></div><div class="bar" aria-hidden="true"><span class="bar-fill"></span><span class="pips"><i></i><i></i><i></i></span></div>${say ? `<p class="timer-say" role="status">${say}</p>` : ''}</div>`;
}

const timers = (p, { seats }) => SAMPLES.timers[p.id].map((card) => `
    <div class="c-card">${card.map((t) => fig(CAPTION[t.state](t, seats), timer(t, seats))).join('')}</div>`).join('');

export { timers };
