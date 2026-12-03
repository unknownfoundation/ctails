  // Display the engine’s current cover: the pause is a state of the table, a cover over all of it; "End the game?" is
  // a native sheet over it.
  var pauseCover, leaveEl, pauseShown = false;
  const PAUSE_OWL = '.pause-owl';
  const PAUSE_BUBBLE = '.pause-bubble';
  let owlSleep, owlPeek, pauseRandom, pauseSeed;
  const pauseLines = { peek:-1, wake:-1 };
  let otherPeekEye = false;

  function closePauseOwl() {
    const art = $(PAUSE_ART,pauseCover);
    delete art.dataset.owlMood;
    $(PAUSE_BUBBLE,art).textContent = '';
  }

  function quietPauseOwl() {
    window.clearTimeout(owlSleep);
    window.clearTimeout(owlPeek);
    closePauseOwl();
  }

  function schedulePausePeek() {
    owlPeek = window.setTimeout(() => showPauseOwl('peek'),
      owlPeekDelay(pauseRandom,ms('--pause-peek-first'),ms('--pause-peek-last')));
  }

  function showPauseOwl(mood) {
    quietPauseOwl();
    const art = $(PAUSE_ART,pauseCover);
    const lines = DATA.owlBoardLines['pause.'+mood];
    const index = nextOwlLine(lines,pauseLines[mood],pauseRandom);
    pauseLines[mood] = index;
    art.dataset.owlMood = mood;
    $(PAUSE_BUBBLE,art).textContent = lines[index];
    if (soundOn) play('critter');
    if (mood === 'peek') {
      art.toggleAttribute('data-owl-eye',otherPeekEye);
      otherPeekEye = !otherPeekEye;
      schedulePausePeek();
    }
    owlSleep = window.setTimeout(() => {
      closePauseOwl();
      if (mood === 'wake') schedulePausePeek();
    },mood === 'wake' ? DATA.pauseOwlLookMs : ms('--pause-lid-open') + ms('--pause-peek-hold'));
  }

  onKey('wakePauseOwl', event => {
    if (!pauseShown || event.repeat || event.target.closest?.('a[href],button,input,textarea,select,summary,[contenteditable]')) return;
    showPauseOwl('wake');
    event.preventDefault();
  });

  observeKeyboardInput(event => {
    if (!pauseShown || event.target !== $(PAUSE_OWL,pauseCover) || event.repeat || event.shiftKey ||
        event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const mainAction = FAMILY_KEYBOARD.find(binding => binding.action === 'pressMainAction');
    if (!mainAction.keys.includes(event.key)) return;
    event.preventDefault();
    resumePlaying();
  });

  function bindPlaySheets() {
    pauseCover = $(PLAY_COVER,table);
    leaveEl = $(LEAVE_DIALOG,table);
    leaveEl.addEventListener('cancel', async event => {
      event.preventDefault();
      await sendPlay('pause');
      await resumePlaying();
    });
    pauseCover.addEventListener('click', event => {
      if (event.target.closest(PAUSE_OWL)) showPauseOwl('wake');
      else if (!event.target.closest(PAUSE_ART)) resumePlaying();
    });
  }

  function showPauseCover(reason,seed) {
    const context = $('.pause-reason',pauseCover);
    const message = reason === 'back' ? 'cover.back' : reason === COVER_SLEPT ? 'cover.slept' : null;
    context.hidden = !message;
    if (message) {
      context.dataset.label = message;
      context.textContent = word(message);
    }
    if (pauseShown) return;
    pauseShown = true;
    table.setAttribute('data-pause-window','');
    holdTable();
    if (seed !== pauseSeed) {
      pauseSeed = seed;
      pauseRandom = seeded((seed ^ OWL_SEED_OFFSET) >>> 0);
      pauseLines.peek = pauseLines.wake = -1;
      otherPeekEye = Boolean(seed % 2);
    }
    schedulePausePeek();
    focusQuiet(d.getElementById('cover-h'));
  }

  function hidePauseCover() {
    if (!pauseShown) return;
    pauseShown = false;
    table.removeAttribute('data-pause-window');
    holdTable();
    quietPauseOwl();
  }

  function coverGame(on, why) {
    table.dataset.cover = on ? why : '';
    pausedIs(on);
    holdTable();
    if (on) {
      if (leaveEl?.open) leaveEl.close();
      showPauseCover(why,playing.table.seed);
    } else {
      hidePauseCover();
      if (leaveEl?.open) leaveEl.close();
    }
  }

  function resume() {
    if (playing?.table && !playing.table.endReason) return resumePlaying();
  }

  let leaveOpener;
  function confirmLeave(opener) {
    leaveOpener = opener;
    $(REPLAY_CONTROL,leaveEl).hidden = opener.matches('a');
    return sendPlay('leave');
  }

  function topPlayCover(covers) {
    if (covers.includes('leave')) return 'leave';
    return covers.length ? 'pause' : null;
  }

  async function paintPlayCover(t,action) {
    if (action === 'visible') backCover = 'back';
    if (action === 'wake') backCover = COVER_SLEPT;
    if (!t.covers.length) backCover = null;
    const {covers} = t;
    const cover = topPlayCover(covers);
    table.dataset.cover = cover === 'leave' ? COVER_ABANDON : covers.includes('sleep') ? COVER_SLEPT :
      covers.includes('away') ? 'away' : cover ? backCover || COVER_PAUSED : '';
    pausedIs(cover !== null);
    holdTable();

    if (cover !== 'leave' && leaveEl.open) {
      leaveEl.close();
      if (action === 'close-leave') focusQuiet(leaveOpener ?? d.getElementById(END_GAME));
    }
    if (cover !== 'pause') hidePauseCover();

    if (cover === 'leave' && !leaveEl.open) leaveEl.showModal();
    if (cover === 'pause') {
      showPauseCover(table.dataset.cover,t.seed);
      if (action === 'close-leave') focusQuiet(leaveOpener ?? d.getElementById(END_GAME));
    }
    updatePlayWake();
  }
