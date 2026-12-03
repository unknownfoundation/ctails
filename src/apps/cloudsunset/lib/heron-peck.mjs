// The natural peck starts ten seconds after the page opens. An addressed peck waits for sight.
const PECK_DELAY = 10_000;

export function observeHeronPeck({ forced, awake, schedule, play, stop }) {
  let due = forced;
  let played = false;

  function peck() {
    if (!due || played || (!forced && !awake())) return;
    played = true;
    play();
  }

  if (!forced) schedule(() => {
    due = true;
    peck();
  }, PECK_DELAY);

  return visible => {
    if (visible) peck();
    else if (played) stop();
  };
}
