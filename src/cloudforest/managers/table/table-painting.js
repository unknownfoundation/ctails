  // A card already in the hand keeps its element, so a change of mode (a fan, then open) is one transition of that element's place.
  function paintLadderFocus(focused) {
    const t=playing?.table;
    if (motionBusy || t?.game!==GAME.ladder || t.question || t.covers.length || t.endReason) return;
    tableScene=readScene(t,[],focused?.closest(HAND_LI)?.dataset.card);
    paintTableOwl(t,playing.actions(),'focus',focused);
  }
  window.addEventListener('resize',() => { finishTableMotion(); layOutTable(); });
  // Bring the whole face into the rail even if native focus considers a partial face visible.
  d.addEventListener('focusin',event => {
    const card = event.target;
    if (card.matches?.('.hand .pick') && (narrow.matches || card.closest('.hand[data-hand-scroll]'))) {
      card.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
    paintLadderFocus(card);
  });
  d.addEventListener('focusout',event=>paintLadderFocus(event.relatedTarget));
  d.addEventListener('freeze', () => sendPlay('sleep'));
  d.addEventListener('resume', async () => { await sendPlay('wake'); await resumeAfterRules(); });
  window.addEventListener('pagehide', () => sendPlay('hide'));
  window.addEventListener('pageshow', event => { if (event.persisted && playing?.table) visibilityMove(); });
  window.addEventListener(STORAGE_EVENT, event => {
    if (reviewing || reviewSetup || !playing?.table || playing.table.endReason) return;
    if (!checkpoints.observes(event.key) || checkpoints.matches(playing.table)) return;
    conflictCover();
  });
  function conflictCover() {
    lostTable = true;
    closeQuestionWindow();
    updatePlayWake();
    window.clearInterval(playingClock);
    coverGame(true,COVER_PAUSED);
    showTabsNotice();
  }
  function playPlace(row,rows) {
    return placeLabel(row.place, rows.filter(r => r.place === row.place).length > 1);
  }
  function playScore(t,row) {
    if (t.game===GAME_LAST_CARD) return {rightAnswers:row.rightAnswers};
    // On Ladder the plate names the top rung beside the reached one, so the rung bar needs no figure of its own.
    const PLATE_RUNG_FIELD='rungOf';
    const PLATE_POINTS_FIELD='points';
    const field=t.game===GAME.ladder?PLATE_RUNG_FIELD:t.game===GAME.collect?t.game:PLATE_POINTS_FIELD;
    return {[field]:row.keys[0]};
  }
  function paintRungBar(bar,rank,target) {
    bar.hidden=rank.rung===undefined;
    if (bar.hidden) return;
    const progress=bar.querySelector('progress');
    progress.max=target;
    progress.value=rank.share*target;
  }
  function paintHandCard(t,seat,id,playable,copyNumber,li = d.createElement('li')) {
    li.removeAttribute('class');
    li.dataset.card = li.dataset.recordId = id;
    li.style.setProperty('--laid-share',laidTiltShare(id));
    const card=t.cardPlaces ? t.cardPlaces[id] : playingCards.get(id);
    if (t.game===GAME_LAST_CARD || t.game===GAME.ladder) paintPhysicalCard(li,card,t,copyNumber);
    else if (t.game===GAME.collect) li.innerHTML=window.CTales.forestBoards.collectFace(card,{service:collectServices.get(card.service),word,suitWord,escape:escapeHtml});
    else paintTableCard(li,card);
    const action=playable.get(id);
    if (action || seat===t.turnSeat && t.game!==GAME.collect) {
      wrapHandCard(li,action);
      if (tableScene.lit.includes(id)) $(CARD,li).dataset.playable='';
    }
    return li;
  }
  function wrapHandCard(row,action) {
    const button=d.createElement('button');
    button.type='button';
    button.className='pick';
    button.disabled=!action;
    if (action) button.dataset.move=JSON.stringify(action);
    // the control's name holds the words its card shows on its caption, so a person who says what they see reaches it
    const card=$(CARD,row);
    const label=cardName(card);
    const effect=card.getAttribute('aria-description');
    if (effect) button.setAttribute('aria-description',effect);
    button.setAttribute('aria-label',label);
    button.append(row.firstElementChild);
    row.append(button);
  }
  // Only the cards that left or that changed place are moved in the document: a card kept in place keeps its running transition.
  function placeHandCards(hand,items) {
    for (const li of [...hand.children]) if (!items.includes(li)) li.remove();
    items.forEach((li,index) => { if (hand.children[index] !== li) hand.insertBefore(li,hand.children[index] ?? null); });
  }
  function showHandCount(seat,count) {
    $('.hand-count',seat).textContent=word('deck.slotCount',{count},count);
  }
  function receiveHandCard(id) {
    const row=table.querySelector('.hand li[data-arriving][data-card="'+CSS.escape(id)+'"]');
    if(!row) return;
    row.removeAttribute('data-arriving');
    showHandCount(row.closest(SEAT),row.parentElement.querySelectorAll('li:not([data-arriving])').length);
  }
  function projectHandSeats(t,receivingSeat) {
    const copies = t.cardPlaces && t.game!==GAME.collect ? readCardCopyNumbers(t) : null;
    const inTurn = receivingSeat ?? tableScene.signals.inTurn;
    const ranks = tableScene.standings;
    const playerNames=boardNames(t);
    const playable = new Map(tableScene.controls.map(control=>control.action).filter(a => ['play','choose','remove'].includes(a.type)).map(a=>[a.id,a]));
    const hasPlaces = ranks.some(row => row.place !== ranks[0].place);
    return {copies,inTurn,ranks,playerNames,playable,hasPlaces};
  }
  function paintPlaySeats(t,receivingSeat,arrivals=[]) {
    positionHands(t,narrow.matches,receivingSeat);
    const {copies,inTurn,ranks,playerNames,playable,hasPlaces}=projectHandSeats(t,receivingSeat);
    for (const row of t.seats) {
      const el = playSeat(row.id);
      const names = [playerNames[row.id]];
      $$(SEAT_NAME,el).forEach((b,i) => { if (names[i]) setName(b,names[i]); });
      $$(PORTRAIT_IMG,el).forEach((img,i) => { if (row.animals[i]) img.src = '../shared/animals/'+row.animals[i]+'.svg'; });
      el.classList.toggle('is-turn',inTurn === row.id);
      el.classList.toggle('is-asked',t.question?.seats.length === 1 && t.question.seats.includes(row.id));
      paintPortraitNames(el, row.animals);
      const rank = tableScene.plates[row.id];
      const place = $(PLACE_WORD,el), medal = $(PLACE_MEDAL,el);
      place.hidden = medal.hidden = !hasPlaces || t.game === GAME.ladder;
      place.textContent = playPlace(rank,ranks);
      medal.textContent = rank.place;
      medal.classList.toggle('first',rank.place === t.rules.shared.firstPlace);
      const score = $(SCORE_LINE,el);
      scoreLine(score,playScore(t,rank),{target:String(t.height)});
      const counts=$('.answer-counts',el);
      const {rightAnswers:right,missedAnswers:missed}=rank;
      counts.textContent=word(t.game===GAME_LAST_CARD?'seat.lastCardAnswerCounts':'seat.answerCounts',{right,missed});
      counts.setAttribute('aria-label',word('seat.answerCountsSpoken',{right,missed}));
      counts.dataset.right=right;
      counts.dataset.missed=missed;
      const hand = $(HAND,el);
      const ids = t.zones['hand:'+row.id] ?? [];
      const scroll = hand.scrollLeft;
      const standing = new Map($$(HAND_LI,hand).map(li => [li.dataset.card,li]));
      placeHandCards(hand,ids.map((id,index) => {
        const li = paintHandCard(t,row.id,id,playable,copies?.get(id),standing.get(id));
        li.toggleAttribute('data-arriving',arrivals.includes(id));
        li.style.setProperty('--i',index);
        return li;
      }));
      hand.style.setProperty('--n',ids.length);
      hand.scrollLeft = scroll;
      hand.hidden = !t.rules.game.handSize || !ids.length;
      showHandCount(el,ids.filter(id=>!arrivals.includes(id)).length);
      // The observer can open a waiting hand again after that seat takes its turn.
      if (row.id === t.turnSeat) {
        el.removeAttribute('data-hand-open');
        $(HAND_TOGGLE,el).setAttribute('aria-expanded','false');
      }
      hand.inert=tableScene.handsInert;
      hand.setAttribute('aria-label',word('seat.hand',{name:names[0]}));
      paintRungBar($('.rung-bar',el),rank,t.height);
      const aim=$('.collect-aim',el);
      if (t.game===GAME.collect) {
        aim.innerHTML=window.CTales.forestBoards.collectAim(rank.aimEntries,rank.matchedEntries,
          {service:id=>collectServices.get(id),word,escape:escapeHtml});
        aim.hidden=false;
      } else aim.hidden=true;
    }
    layOutTable();
  }
  function readScene(t,events,focusedCard=null) {
    return sceneOf(t,events,{actions:playing.actions(),rule:playingGame,variants:DATA.shared.owlVariants,
      captionsShown:showCardCaptions,focusedCard,previous:previousView,boardLines:DATA.owlBoardLines});
  }

  async function paintPlaying(t,events,action) {
    if (!t || events.some(e=>e.type==='newerTableFound')) return paintPosition(t,events,action);
    const scene=readScene(t,events);
    if (motionBusy && action==='clock') return;
    freezeTableMotion(Boolean(t.covers.length));
    if (motionBusy && action && COVER_ACTIONS.includes(action)) {
      tableScene=scene;
      soundScene(scene.cues);
      await paintPlayCover(t,action);
      if (action==='resume' && !t.covers.length) {
        if (questionWindow.hidden) focusTableAfterPlay(t,{action});
        else restoreQuestionFocus(questionPhase);
      }
      return;
    }
    tableScene=scene;
    if (scene.moves.length || action==='next' && !questionWindow.hidden) {
      startTableMotion(()=>paintPosition(t,events,action),showGameProblem,()=>{
        paintDeckArrow(tableScene.deckArrow);
        paintLadderFocus(d.activeElement);
      });
      return;
    }
    return paintPosition(t,events,action);
  }

  function paintFlashBoardCount(t) {
    const figure=$(C_FIG,table);
    figure.hidden=t.game!==GAME.flash || t.flash.total===1;
    if (figure.hidden) {
      figure.textContent='';
      delete figure.dataset.board;
      delete figure.dataset.boardCount;
    } else {
      const board=t.flash.index+1;
      const total=t.flash.total;
      figure.dataset.board=board;
      figure.dataset.boardCount=total;
      // boards left, as the decks count
      figure.textContent=word('score.flashBoard',{board:total-board+1,total});
      figure.toggleAttribute('data-last-deck',board===total);
    }
  }
  async function paintFinishedTable(t,action,moves,draws,beforeDraw) {
    const leaving=moves.find(move=>move.to==='pile');
    const origin=leaving && pileMoveOrigin(leaving);
    if (tableScene.pileShown) paintPile(t);
    closeQuestionWindow();
    window.clearInterval(playingClock);
    updatePlayWake();
    main.dataset.seats=table.dataset.seats=String(t.seats.length);
    paintPlaySeats(t,null,draws);
    if(leaving) await movePileCard(t,leaving,origin);
    if (draws.length) await moveToSlots(draws,'take',beforeDraw,receiveHandCard);
    holdTurnLight = false;
    if (table.dataset.cover) coverGame(false);
    return showPlayReport(t,!reviewing || !!action || address.get(PARAM.ceremony)==='1');
  }
  async function paintPosition(t,events,action) {
    if (events.some(e => e.type === 'newerTableFound')) { conflictCover(); return; }
    if (!t) return;
    const lastCardStep = t.game===GAME_LAST_CARD && action;
    const playsEffect = lastCardStep === 'next' && !t.question && !questionWindow.hidden;
    const {moves,cues}=tableScene;
    if(moves.some(move=>move.kind==='gather')) table.setAttribute('data-rebuilding','');
    const draws=moves.filter(move=>move.kind==='take').map(move=>move.card);
    const beforeDraw = draws.length && t.rules.game.handSize ? measureHandsBeforeDraw() : null;
    if (lastCardStep==='play' || playsEffect) freezeTurnLight();
    if (playsEffect) await foldLastCardQuestion();
    if (t.report) {
      return paintFinishedTable(t,action,moves,draws,beforeDraw);
    }
    const abandoned = events.find(e => e.type === 'abandoned');
    if (abandoned) {
      window.clearInterval(playingClock);
      updatePlayWake();
      leaveEndedTable();
      return;
    }
    main.dataset.screen = 'play';
    table.dataset.engine = t.game;
    table.dataset.game = t.game;
    table.toggleAttribute('data-hand-table',Boolean(t.rules.game.handSize));
    main.dataset.seats = table.dataset.seats = String(t.seats.length);
    const started = events.some(e=>e.type==='started');
    const handover=!started && events.some(event=>event.type==='turnOpened');
    const receivingSeat=handover && draws.length ? previousView?.turnSeat : null;
    const deal=moves.filter(move=>move.kind==='deal' || move.kind==='board-deal');
    const receipts=deal.map(move=>move.card);
    if (receipts.length) {
      table.setAttribute(OPENING_DEAL,'');
      table.setAttribute('data-before-deal','');
    }
    if (t.game===GAME.collect && t.rules.game.fixedListEntries!==previousView?.rules?.game.fixedListEntries) {
      const count=t.rules.game.fixedListEntries;
      const selected=count===DATA.offers[GAME.collect].defaultListEntries ? '' : 'services-'+count;
      for (const link of d.querySelectorAll('#rules-open, [data-paused-tool=rules]')) link.hash=selected;
    }
    if (started) {
      closeSet(true);
      if (end) end.hidden=true;
      window.scrollTo({top:0,behavior:'instant'});
    }
    const drawButton = d.getElementById(DRAW_CARD);
    const clockOnly = action === 'clock' && previousView?.phase === t.phase;
    let question, questionMotion;
    const priorQuestionFocus = questionFocus;
    if (!clockOnly) {
      if (tableScene.questionWindow==='closed') closeQuestionWindow(!!t.covers.length);
      if (!t.question) questionPhase = null;
      const toPile=moves.find(move=>move.to==='pile');
      const origin=toPile && pileMoveOrigin(toPile);
      if (t.way === ANSWERS_ALOUD) table.dataset.answers = ANSWERS_ALOUD; else delete table.dataset.answers;
      d.getElementById(PAGE_HEADING).textContent = gameName(t.game);
      paintPlaySeats(t,receivingSeat,[...draws,...receipts]);
      const actions = tableScene.controls.map(control=>control.action);
      const canDraw = actions.some(({type})=>type==='draw');
      showTableCentre(t,canDraw);
      paintDeckArrow(!motionBusy && tableScene.deckArrow);
      drawButton.hidden=!canDraw;
      if (tableScene.pileShown) paintPile(t);
      if(toPile) {
        await movePileCard(t,toPile,origin);
        if(soundOn) play(SOUND_KNOCK);
      }
      question = paintBoardPanel(t,{action,actions,handover});
      paintFlashBoardCount(t);
      await paintPlayCover(playing.table ?? t,action);
      if(!receivingSeat) {
        if(!moves.some(move=>move.kind==='gather')) paintTableOwl(t,actions,action,d.activeElement);
        paintActingSeat(t,mover(),tableScene.plates[mover().dataset.p].gold);
      }
      const actor = tableScene.signals.actor && playSeat(tableScene.signals.actor);
      layOutTable();
      if (question && tableScene.questionWindow!=='closed') {
        const landed = lastCardStep === 'play' ? $(TOP_CARD,table).getBoundingClientRect() : null;
        paintQuestionContents(t.game,question);
        paintQuestionAttribution(t,actor);
        openQuestionWindow();
        if (landed) {
          questionWindow.inert = true;
          questionMotion = openLastCardQuestion(landed).finally(() => { questionWindow.inert = false; });
        }
        if (lastCardStep && t.question.judged && !previousView?.question?.judged) questionMotion = swapLastCardVerdict();
      }
    }
    paintTableClock(t);
    paintDecks(t);
    paintQuestionClock(t,events);
    if (question && !questionWindow.hidden && !questionMotion) {
      tablePauseFocus = null;
      restoreQuestionFocus(question.phase,priorQuestionFocus);
    }
    if (started && questionWindow.hidden && !t.covers.length) {
      if (!drawButton.hidden) focusPlay(drawButton);
      else focusQuiet(d.getElementById(PAGE_HEADING));
    }
    if (receipts.length) {
      paintDealOwl(t);
      await moveOpeningDeal(deal,{started});
      paintTableOwl(t,playing.actions(),'deal',d.activeElement);
      light();
    } else {
      if (draws.length) await moveToSlots(draws,'take',beforeDraw,receiveHandCard);
      if(receivingSeat) {
        await settleHandover();
        paintPlaySeats(t);
        paintActingSeat(t,mover(),tableScene.plates[mover().dataset.p].gold);
        paintTableOwl(t,playing.actions(),action,d.activeElement);
      }
      const gathered=moves.find(move=>move.kind==='gather');
      if(gathered) {
        paintTableOwl(t,playing.actions(),action,d.activeElement);
        await shufflePile({cards:gathered.card,position:t});
        tableScene=readScene(playing.table,[]);
        paintTableOwl(playing.table,playing.actions(),action,d.activeElement);
      }
      if (playsEffect) {
        holdTurnLight=false;
        light();
      }
    }
    soundScene(cues);
    for (const event of events) playTableEvent(event,t,action);
    if (!clockOnly && !t.covers.length) focusTableAfterPlay(t,{action,handover:handover && questionWindow.hidden});
    if (reviewSetup && action && !playingClock) armPlayClock();
    await questionMotion;
    if (question && !playing.table.covers.length && !questionWindow.hidden) {
      playing.questionShown(t);
      if (questionMotion) {
        tablePauseFocus = null;
        restoreQuestionFocus(question.phase,priorQuestionFocus);
      }
    }
    previousView = t;
  }
