  // The timer presents the engine clock and its chosen countdown signal.
  function clockFigure(seconds) {
    return formatClockFigure(seconds, fields => say('timer.clock', fields));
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
    const { secondsLeft, signal } = controls(sitting);
    timer.dataset.signal = signal;
    runBar(timer);
    $('.timer-fig', timer).textContent = clockFigure(secondsLeft);
  }
