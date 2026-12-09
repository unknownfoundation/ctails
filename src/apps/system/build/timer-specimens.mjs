// The specimen's narration and caption are chosen from its supplied timer state.
import { renderWord } from './locales.mjs';
import { SAMPLES } from './content.mjs';

const PAUSED = 'paused';

// the words of a moment: its caption and its line, by the moment's state; Cloud Forest's own where it has them
const renderSecondsWord = (t) => renderWord('timer.seconds', { n: t.seconds }, t.seconds);
const CAPTION = {
  running: () => renderWord('timer.running'),
  ten: (t) => renderSecondsWord(t),
  half: (t) => renderSecondsWord(t),
  pulse: (t) => renderWord('timer.pulse', { seconds: renderSecondsWord(t) }),
  still: (t) => renderWord('timer.stillForm', { seconds: renderSecondsWord(t) }),
  up: (t, seats) => renderWord(seats ? 'timer.upNoAnswer' : 'verdict.late'),
  paused: () => renderWord('timer.pausedHold'),
};
const renderSecondsLeftWord = t => renderWord('timer.secondsLeft', { n: t.seconds }, t.seconds);
const SAY = {
  running: () => '',
  ten: renderSecondsLeftWord, half: renderSecondsLeftWord, pulse: renderSecondsLeftWord, still: renderSecondsLeftWord,
  up: (t, seats) => renderWord(seats ? 'timer.upSaid' : 'verdict.late'),
  paused: () => renderWord('timer.paused'),
};


export function prepareTimerSpecimens(product, hasSeats) {
  return SAMPLES.timers[product.id].map(card => card.map(moment => {
    const [minutes, seconds] = moment.figure.split(':');
    return { moment, caption: CAPTION[moment.state](moment, hasSeats), narration: SAY[moment.state](moment, hasSeats),
      words: renderWord(hasSeats ? 'timer.toAnswer' : 'timer.left'), isPaused: moment.signal === PAUSED,
      figure: renderWord('timer.clock', { minutes, seconds }) };
  }));
}
