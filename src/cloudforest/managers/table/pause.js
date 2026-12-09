  // The cover keeps the table in view while both clocks are stopped.
  var pauseCover, leaveEl, pauseShown = false;
  let confirmingEnd = false;
  let leavingByBack = false;
  let returningToMenu = false;
  // Two entries for one live visit give Back a same-document edge before it can leave the table.
  const TABLE_HISTORY = 'forestTableHistory';
  const BEFORE_TABLE = 'before';
  const AT_TABLE = 'playing';
  const PREVIOUS_PAGE_OFFSET = -2;
  const PAUSE_OWL = '.pause-owl';
  const PAUSE_BUBBLE = '.pause-bubble';
  let owlSleep, owlPeek, pauseRandom, pauseSeed;
  const pauseLines = { peek:-1, wake:-1 };
  let otherPeekEye = false;

  async function openRulesFromTable(href) {
    const tableId = playing.table.tableId;
    await sendPlay('pause');
    if (playing.table?.tableId !== tableId || !playing.table.covers.includes('pause')) return;
    window.history.replaceState({...window.history.state,[RULES_DEPARTURE]:tableId},'');
    // A cached return must not restore the visible Pause while the engine releases its covers.
    hidePauseCover();
    const rules = new URL(href);
    // File pages do not supply a referrer; Back still needs to identify a departure from play.
    if (rules.protocol==='file:') rules.hash='from-table:'+rules.hash.slice(1);
    location.assign(rules.href);
  }

  async function resumeAfterRules() {
    const id = window.history?.state?.[RULES_DEPARTURE];
    if (!id || !playing?.table || lostTable) return;
    if (id !== playing.table.tableId) {
      clearRulesDeparture();
      return;
    }
    if (d.hidden || !playing.actions().some(({type})=>type==='resume')) return;
    quietRulesReturn = true;
    clearRulesDeparture();
    await resumePlaying();
  }

  function clearRulesDeparture() {
    const state = window.history.state;
    if (!Object.hasOwn(state ?? {},RULES_DEPARTURE)) return;
    const rest = {...state};
    delete rest[RULES_DEPARTURE];
    window.history.replaceState(rest,'');
  }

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
    },mood === 'wake' ? DATA.pauseOwlLookMilliseconds : ms('--pause-lid-open') + ms('--pause-peek-hold'));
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

  function bindPauseCover() {
    pauseCover = $(PLAY_COVER,table);
    leaveEl = d.getElementById('leave');
    leaveEl.addEventListener('cancel', event => {
      event.preventDefault();
      resumePlaying();
    });
    pauseCover.addEventListener('click', event => {
      if (event.target.closest(PAUSE_OWL)) showPauseOwl('wake');
      else if (!event.target.closest(PAUSE_ART+', .pause-actions')) resumePlaying();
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
    pauseCover.setAttribute('data-window-open','');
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
    pauseCover.removeAttribute('data-window-open');
    holdTable();
    quietPauseOwl();
  }

  function confirmEndGame(byBack = false) {
    if (lostTable || playing.table.endReason) return;
    if (confirmingEnd) {
      if (byBack) leavingByBack = true;
      return;
    }
    const covers = playing.table.covers;
    if (covers.length && !playing.actions().some(({type})=>type===ABANDON)) return;
    confirmingEnd = true;
    leavingByBack = byBack;
    tablePauseFocus = {control:d.getElementById(END_GAME)};
    if (covers.length) return paintPlayCover(playing.table);
    return sendPlay('pause');
  }

  function closeEndConfirmation() {
    confirmingEnd = false;
    leavingByBack = false;
    if (leaveEl?.open) leaveEl.close();
  }

  function guardPlayHistory() {
    const state = window.history.state;
    if (state?.[TABLE_HISTORY] === AT_TABLE || window.history.length < 2) return;
    window.history.replaceState({...state,[TABLE_HISTORY]:BEFORE_TABLE},'');
    window.history.pushState({...state,[TABLE_HISTORY]:AT_TABLE},'');
  }

  function showGameMenu() {
    const catalogue = reviewing || reviewSetup ? 'index.html?' + PARAM.screen + '=setup' : 'index.html';
    window.history.replaceState({[ENDED_VISIT]:gameStorageUnavailable},'',catalogue);
    location.reload();
  }

  function leaveEndedTable() {
    if (window.history.state?.[TABLE_HISTORY] !== AT_TABLE) return showGameMenu();
    if (leavingByBack) {
      window.history.go(PREVIOUS_PAGE_OFFSET);
      return;
    }
    returningToMenu = true;
    window.history.back();
  }

  window.addEventListener('popstate', event => {
    if (event.state?.[TABLE_HISTORY] !== BEFORE_TABLE) return;
    if (returningToMenu) {
      returningToMenu = false;
      return showGameMenu();
    }
    if (!playing?.table || playing.table.endReason || lostTable) return window.history.back();
    window.history.pushState({...event.state,[TABLE_HISTORY]:AT_TABLE},'');
    confirmEndGame(true);
  });

  function coverGame(on, why) {
    closeEndConfirmation();
    table.dataset.cover = on ? why : '';
    if (on) $(PAUSE_END,pauseCover).disabled = true;
    pausedIs(on);
    holdTable();
    if (on) showPauseCover(why,playing.table.seed);
    else hidePauseCover();
  }

  function resume() {
    if (playing?.table && !playing.table.endReason) return resumePlaying();
  }

  function projectPauseCover(t) {
    const returnedFromRules = Boolean(t.tableId && window.history.state?.[RULES_DEPARTURE] === t.tableId);
    const {covers} = t;
    const covered = covers.length > 0;
    // The confirmation is a view of an ordinary engine pause, never a distinct saved position.
    const confirmation = confirmingEnd && covers.length === 1 && covers[0] === 'pause' && !lostTable;
    // A rules return is not a tab departure while its lifecycle events settle.
    const reason = returnedFromRules ? COVER_PAUSED : covers.includes('sleep') ? COVER_SLEPT :
      covers.includes('away') ? 'away' : backCover || COVER_PAUSED;
    return {returnedFromRules,covered,confirmation,reason};
  }
  async function paintPlayCover(t,action) {
    if (action === 'visible') backCover = 'back';
    if (action === 'wake') backCover = COVER_SLEPT;
    if (!t.covers.length) {
      backCover = null;
      clearRulesDeparture();
    }
    const {returnedFromRules,covered,confirmation,reason}=projectPauseCover(t);
    if (!confirmation) closeEndConfirmation();
    $(PAUSE_END,pauseCover).disabled = lostTable || !playing.actions().some(({type})=>type===ABANDON);
    table.dataset.cover = confirmation ? 'abandon' : covered ? reason : '';
    pausedIs(covered);
    holdTable();
    if (confirmation) {
      hidePauseCover();
      if (!leaveEl.open) {
        const lines = DATA.shared.owlVariants['cover.leave'];
        d.getElementById('leave-owl').textContent = lines[(t.seed + t.completedTurns) % lines.length];
        leaveEl.showModal();
        // the first action takes the focus quietly after a pointer or Back, with its ring only for the keyboard
        giveBack(leaveEl.querySelector('[autofocus]'));
      }
    } else if (covered && !returnedFromRules) showPauseCover(reason,t.seed);
    else hidePauseCover();
    updatePlayWake();
  }
