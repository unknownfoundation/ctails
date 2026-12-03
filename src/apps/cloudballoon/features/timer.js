  // The engine settles a monotonic instant on each input. Only the display ticks.
  const SIGNAL_WORDS = { 60: 'timer.oneMinuteLeft', 30: 'timer.thirtySecondsLeft', 10: 'timer.tenSecondsLeft' };
  const SECONDS_PER_MINUTE = 60;
  function clockFigure(seconds) {
    return say('timer.clock', { minutes: Math.floor(seconds / SECONDS_PER_MINUTE),
      seconds: String(seconds % SECONDS_PER_MINUTE).padStart(2, '0') });
  }
  let clock = null, away = false;
  const pendingSignals = [];
  function clockAvailable() { return !document.hidden && !away && !dialog && notice.hidden; }
  function stopClock() { clearInterval(clock); clock = null; }
  function runClock() {
    stopClock();
    if (!sitting || sitting.phase !== 'question' || !clockAvailable() || reviewClock) return;
    const tag = inputTag();
    clock = setInterval(() => dispatch({ ...tag, type: 'tick' }), ms('--clock-tick'));
  }
  function announceSignal(event) {
    pendingSignals.push(event);
    flushSignals();
  }
  function flushSignals() {
    if (!clockAvailable()) return;
    for (const event of pendingSignals.splice(0)) {
      const line = document.createElement('span');
      put(line, SIGNAL_WORDS[event.signalId], { n: event.figure });
      $(SIGNAL_LOG).append(line, ' ');
    }
  }
  function syncClock() {
    if (!sitting) return;
    if (away && !document.hidden && !dialog && sitting.phase === 'question') {
      openDialog('d-away', $(STEM, liveCard));
      return;
    }
    dispatch({ type: 'visibility', visible: clockAvailable() });
    runClock();
    flushSignals();
  }
  // The bar stands where the quiz's own clock says (the time left over the time given), then, while that clock runs,
  // runs down to nothing in one straight transition over the time left. Each draw starts the run again from the clock's
  // value, so a pause, a new question or a return from the background leaves no jump; the clock stays the
  // only source, and the browser only draws between its readings.
  function runBar(timer) {
    const left = sitting.remainingMs / sitting.durationMs;
    timer.style.setProperty('--run', 0);
    timer.style.setProperty('--left', left);
    if (sitting.runningSince === null || sitting.phase !== 'question' || !sitting.remainingMs) return;
    void timer.offsetWidth;
    timer.style.setProperty('--run', sitting.remainingMs);
    timer.style.setProperty('--left', 0);
  }
  function drawTimer() {
    const timer = $(TIMER, liveCard);
    const active = RULES.signals.find(item => sitting.signalsSent.includes(item.signal) && sitting.remainingMs <= item.at * MS_PER_SECOND);
    const signal = active?.signal ?? 'none';
    timer.dataset.signal = signal;
    runBar(timer);
    $('.timer-fig', timer).textContent = clockFigure(controls(sitting).secondsLeft);
  }
