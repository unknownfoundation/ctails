  // The engine settles a monotonic instant on each input. Only the display ticks.
  const SIGNAL_WORDS = { 60: 'timer.oneMinuteLeft', 30: 'timer.thirtySecondsLeft', 10: 'timer.tenSecondsLeft' };
  let clockInterval = null, isAway = false;
  const pendingSignals = [];
  function clockAvailable() { return !document.hidden && !isAway && !dialog; }
  function stopClock() { clearInterval(clockInterval); clockInterval = null; }
  function runClock() {
    stopClock();
    if (!sitting || sitting.phase !== 'question' || !clockAvailable() || isReviewClockHeld) return;
    const tag = inputTag();
    clockInterval = setInterval(() => dispatch({ ...tag, type: 'tick' }), ms('--clock-tick'));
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
    if (isAway && !document.hidden && !dialog && sitting.phase === 'question') {
      openDialog('d-away', $(STEM, liveCard));
      return;
    }
    dispatch({ type: 'visibility', visible: clockAvailable() });
    runClock();
    flushSignals();
  }
