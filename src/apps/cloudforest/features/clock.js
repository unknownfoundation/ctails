  // The engine supplies the remaining time and the warning thresholds.
  var SIGNALS = DATA.shared.timer.signals.slice().sort(function (a, b) { return a - b; });
  const FINAL_TICKS = DATA.shared.timer.lastTicks;
  var clock = { left: 0, total: 0 };
  // the signal a reading is at, as the page names it: a signal's seconds, or '0' above them all. A signal at or above
  // the whole time would stand at the start of the answer, so only the signals under it count.
  var NO_SIGNAL = '0';
  function signalOf(s) { var at = signalAt(s, SIGNALS.filter(function (signal) { return signal < clock.total; })); return at === undefined ? NO_SIGNAL : String(at); }
  function showClock(sig) {
    table.dataset.signal = sig;
    if (questionWindow) questionWindow.dataset.signal = sig;
    if (lantern) lantern.dataset.look = LOOK[sig] || '0';
    if (questionWindow) $$(CLOCK_FIGURE,questionWindow).forEach(el => { el.textContent = clockFigure(clock.left); });
  }


  function paintTableClock(t) {
    const seconds = Math.floor(t.activeMs / MS_PER_S);
    const minutes = Math.floor(seconds / CLOCK_MINUTE);
    const hours = Math.floor(minutes / CLOCK_MINUTE);
    const minuteReading = minutes % CLOCK_MINUTE;
    const secondReading = seconds % CLOCK_MINUTE;
    const reading = [hours,minuteReading,secondReading].map(value=>String(value).padStart(2,'0')).join(':');
    paintElapsed($('.title .game-elapsed',table),reading,`PT${hours}H${minuteReading}M${secondReading}S`);
    paintElapsed($('.pause-clock .game-elapsed',table),tableClock(t.activeMs),`PT${seconds}S`);
  }

  function paintDecks(t) {
    const {decksLeft,isLastDeck,deck} = tableScene;
    const cardsLeft=deck.count;
    const holder = $(DECKS_LEFT,table), badge = $(DECK_STACK + ' .deck-left',table);
    const counted = decksLeft !== undefined && cardsLeft > 0;
    holder.hidden = !counted;
    if (badge) badge.hidden = !counted;
    if (!counted) {
      badge?.closest(DECK_STACK)?.removeAttribute('aria-description');
      return;
    }
    $('.decks-count',holder).textContent = word('clock.decksOf',{count:decksLeft,total:t.rules.game.deckRebuildLimit});
    $('.decks-words',holder).textContent = isLastDeck ? word('clock.lastDeck') : word('clock.decksLeft',{count:decksLeft},decksLeft);
    holder.toggleAttribute('data-last-deck', isLastDeck);
    if (badge) {
      badge.textContent = String(cardsLeft);
      badge.toggleAttribute('data-last-deck', isLastDeck);
      badge.closest(DECK_STACK)?.setAttribute('aria-description', word('heap.cardsLeft',{count:cardsLeft},cardsLeft));
    }
  }

  function paintElapsed(time,reading,duration) {
    if (time.textContent===reading) return;
    time.textContent=reading;
    time.dateTime=duration;
  }

  function paintQuestionClock(t,events) {
    $(PILE_TIME,table).setAttribute('aria-hidden',String(!!t.question && !t.question.revealed));
    if (t.answerLeftMs > 0 && !t.question?.revealed) {
      clock.total = answerSecondsOf(t.answerMs);
      clock.left = Math.ceil(t.answerLeftMs/MS_PER_S);
      const inFinalCount = FINAL_TICKS.includes(clock.left);
      const warning = signalOf(clock.left);
      showClock(inFinalCount ? String(FINAL_TICKS[0]) : warning);
      const signal = inFinalCount ? clock.left : Number(warning);
      const minute = signal === CLOCK_MINUTE;
      const text = signal ? word(minute ? 'timer.minutesLeft' : 'timer.secondsLeft',
        {count:minute ? signal / CLOCK_MINUTE : signal}) : '';
      $$('.t-word',questionWindow).forEach(el => {
        el.removeAttribute('aria-live');
        const message = text || word('timer.toAnswer');
        if (el.textContent!==message) el.textContent=message;
        el.classList.toggle('signal-word',!!text && !inFinalCount);
      });
      if (text && events.some(e=>e.type==='signal')) tell(text);
    } else {
      if (!t.question) { table.dataset.signal = NO_SIGNAL; $(TIMER_SETTING,table).textContent = clockFigure(answerSecondsOf(t.answerMs)); }
    }
  }
