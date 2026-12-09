  // A replay starts from the saved setup.
  const NOTE_DURATION_TOKEN = '--snd-note';
  function focusTableAfterPlay(t,{action,handover}) {
    if (action==='resume' && (!questionWindow.hidden || tablePauseFocus && restoreTableFocus())) return;
    window.CTales.forestBoards.focusAfterTableAction(t,{
      table,seat:mover(),drawButton:d.getElementById(DRAW_CARD),focusTarget:tableScene.focus,
      heading:d.getElementById(PAGE_HEADING),handover,action,pickSelector:PICK,suitSelector:SUITS_BUTTON,visiblePlayTarget,focusPlay,
    });
  }
  function updatePlayWake() {
    const wanted = () => playing?.table && !reviewing && !reviewSetup && !lostTable && !d.hidden &&
      !playing.table.endReason && !playing.table.covers.length && DATA.shared.keepScreenAwake;
    if (!wanted()) {
      if (heldWake) heldWake.release().catch(showGameProblem);
      return;
    }
    if (heldWake || requestingWake || !navigator.wakeLock) return;
    requestingWake=true;
    navigator.wakeLock.request('screen').then(lock => {
      if (!wanted()) return lock.release();
      heldWake=lock;
      lock.addEventListener('release',()=>{ if (heldWake===lock) heldWake=null; });
    }).catch(showGameProblem).finally(()=>{ requestingWake=false; });
  }
  function soundScene(cues) {
    if(!soundOn) return;
    for(const cue of cues){
      const delay=cue.after==='cardTurn'?ms(NOTE_DURATION_TOKEN)*2:cue.after==='verdict'?ms('--dur-turn'):0;
      play(cue.name,delay);
    }
  }
  function playTableEvent(e,t) {
    if (t.phase==='suit' && previousView?.phase!=='suit' && e.type==='effectChoice') openSuitChoice();
    if (e.type === 'verdict') for (const row of e.seatOutcomes) {
      const key = row.outcome==='late' ? 'verdict.noAnswer'
        : row.outcome===STATE_WRONG && t.question.mode===ANSWERS_ALOUD ? 'verdict.missed' : 'verdict.'+row.outcome;
      tell(word(key));

    }
  }
  async function restartFromConfirmation(control) {
    if (control.disabled || lostTable || !confirmingEnd) return;
    const draft=(reviewing ? null : preferences.forTable(playing.table.tableId)) ?? playDraft;
    const before=playing.table.tableId;
    const rule=DATA.offers[draft.game];
    const offer=selectedOffer({rule,cards:[...playingCards.values()],areas:draft.areas,seats:draft.seats.length});
    if (!isOfferReady(rule,offer) || rule.listKits && !offer.counts.includes(draft.services) ||
        rule.heights && !offer.counts.includes(draft.height) || !validSetupPortraits(draft.seats)) {
      showGameProblem(new Error('The table cannot restart with its current settings'));
      return;
    }
    control.disabled = true;
    try {
      if (motionBusy) {
        finishTableMotion();
        await tableMotionDone;
        freezeTableMotion(false);
      }
      holdTurnLight = false;
      const result=await playing.start(engineDraft(draft,playName));
      if (!result.table) showGameProblem(new Error('The table cannot restart with its current settings'));
      else if (playing.table.tableId !== before && !lostTable) armPlayClock();
    } finally {
      control.disabled = false;
    }
  }

  async function replayPosition() {
    const draft=(reviewing ? null : preferences.forTable(playing.table.tableId)) ?? playDraft;
    await Promise.all([loadAnswerIndex(),styleTable(),loadDecks(draft.areas)]);
    setGame(draft.game,draft);
    openSet(1,d.getElementById(END_AGAIN));
  }

  async function returnToGameChoice() {
    if (!reviewing) await playing.home();
    location.assign('index.html');
  }
