// The engine supplies the remaining time and the warning thresholds.
import { gameData, LANTERN_LOOKS } from '../../game-tables.mjs';
import { signalAt } from '../../../shared/adapters/countdown-signal.mjs';
import { table, lantern, $$, $ } from '../../board-page.mjs';
import { questionWindow } from './question-window.mjs';
import { CLOCK_FIGURE } from './dom-hooks.mjs';
import { formatClockFigure, SECONDS_PER_MINUTE } from '../../../shared/lib/clock-figure.mjs';
import { MILLISECONDS_PER_SECOND } from '../scene/token-reads.mjs';
import { answerSecondsOf } from '../../engine/table.mjs';
import { word, tell } from '../../adapters/script-words.mjs';

  let SIGNALS;
  let FINAL_TICKS;
  let clock;
  // the signal a reading is at, as the page names it: a signal's seconds, or '0' above them all. A signal at or above
  // the whole time would stand at the start of the answer, so only the signals under it count.
  const NO_SIGNAL = '0';
  function signalOf(s) { const at = signalAt(s, SIGNALS.filter((signal) => signal < clock.total)); return at === undefined ? NO_SIGNAL : String(at); }
  function showClock(sig) {
    table.dataset.signal = sig;
    if (questionWindow) questionWindow.dataset.signal = sig;
    if (lantern) lantern.dataset.look = LANTERN_LOOKS[sig] || '0';
    if (questionWindow) $$(CLOCK_FIGURE,questionWindow).forEach(el => { el.textContent = formatClockFigure(clock.left); });
  }


  export function paintTableClock(t) {
    const seconds = Math.floor(t.activeMs / MILLISECONDS_PER_SECOND);
    const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
    const hours = Math.floor(minutes / SECONDS_PER_MINUTE);
    const minuteReading = minutes % SECONDS_PER_MINUTE;
    const secondReading = seconds % SECONDS_PER_MINUTE;
    const reading = [hours,minuteReading,secondReading].map(value=>String(value).padStart(2,'0')).join(':');
    // the game's time, never the answer's countdown
    const duration=`PT${hours}H${minuteReading}M${secondReading}S`;
    paintElapsed($('.title .game-elapsed',table),reading,duration);
    paintElapsed($('.pause-clock .game-elapsed',table),reading,duration);
  }

  function paintElapsed(time,reading,duration) {
    if (time.textContent===reading) return;
    time.textContent=reading;
    time.dateTime=duration;
  }

  export function paintQuestionClock(t,events) {
    if (t.answerLeftMs > 0 && !t.question?.revealed) {
      clock.total = answerSecondsOf(t.answerMs);
      clock.left = Math.ceil(t.answerLeftMs/MILLISECONDS_PER_SECOND);
      const inFinalCount = FINAL_TICKS.includes(clock.left);
      const warning = signalOf(clock.left);
      showClock(inFinalCount ? String(FINAL_TICKS[0]) : warning);
      const signal = inFinalCount ? clock.left : Number(warning);
      const minute = signal === SECONDS_PER_MINUTE;
      const text = signal ? word(minute ? 'timer.minutesLeft' : 'timer.secondsLeft',
        {count:minute ? signal / SECONDS_PER_MINUTE : signal}) : '';
      $$('.t-word',questionWindow).forEach(el => {
        el.removeAttribute('aria-live');
        const message = text || word('timer.toAnswer');
        if (el.textContent!==message) el.textContent=message;
        el.classList.toggle('signal-word',!!text && !inFinalCount);
      });
      if (text && events.some(e=>e.type==='signal')) tell(text);
    } else if (!t.question) {
      table.dataset.signal = NO_SIGNAL;
    }
  }

export function initializeClockDisplay() {
  SIGNALS = gameData.shared.timer.signals.slice().sort((a, b) => a - b);
  FINAL_TICKS = gameData.shared.timer.lastTicks;
  clock = { left: 0, total: 0 };
}

