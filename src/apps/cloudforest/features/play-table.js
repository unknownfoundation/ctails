  // A live table and an addressed review both draw accepted engine positions.
  var tableScene, playing, playingCards, playingGame, collectServices, playingClock, previousView, lostTable, heldWake;
  const STORAGE_EVENT = 'storage';
  var playDraft, showCardCaptions, backCover, requestingWake, reviewing;

  function playSeat(id) { return seats.find(el => el.dataset.p === id); }
  function playName(id) { return nameOf(playSeat(id)); }
  function tableChoices(t) {
    const rule=t.rules.game;
    return {...(rule.deckChoices && {decks:rule.deckRebuildLimit}),
      ...(t.game===GAME.collect && {services:rule.fixedListEntries})};
  }
  function engineDraft(settings, nameAtSeat) {
    const players = [];
    for (const seat of settings.seats) {
      seat.slots.forEach((slot,index) => {
        players[slot] = {name:nameAtSeat(seat.id,slot),animal:seat.animals[index]};
      });
    }
    return {...settings,players};
  }
  function setupPosition(g,value) {
    const rows = $$(PLAYER_ROWS,setEl);
    const count = Number(value);
    const animals = rows.slice(0,count).map(row => $(DRAW_ANIMAL_IMG,row).dataset.animal);
    const seats = seatsForTable(count,animals);
    const names = rows.map(row=>cappedSeatName($(NAME_IN,row).value));
    const settings = {game:g,seats,names,way:waySaid() ? ANSWERS_ALOUD : DATA.offers[g].ways[0],
      ...(DATA.offers[g].captionShown!==undefined && {captionShown:$(CAPTION_SWITCH,setEl).checked}),
      ...(g===GAME.ladder && {height:lengthChoice?.value}),...(g===GAME.collect && {services:lengthChoice?.value}),...(DATA.offers[g].deckChoices && {decks:setupDecks()}),
      areas:selectedAreas(),answerSeconds:setupSeconds()};
    return engineDraft(settings,(_,slot)=>names[slot] || $(NAME_IN,rows[slot]).placeholder);
  }
  function validSetupPortraits(rows) {
    const portraits=rows.flatMap(row=>row.animals);
    return new Set(portraits).size===portraits.length && portraits.every(portrait=>ANIMALS.includes(portrait));
  }
  function makePlaying(g,areas,options={}) {
    playingGame = g===GAME.collect ? collect : readScheduledGames()[g];
    // Both links leave by the same rules page and resume the same table on return.
    for (const link of [d.getElementById(RULES_OPEN),$(PAUSE_RULES)]) link.href=DATA.rulesPages[g];
    const cards = areas.flatMap(id => decks.get(id));
    reviewing = !!options.keeper;
    showCardCaptions=options.captionShown ?? DATA.offers[g].captionShown;
    lostTable = false;
    boardDetail = {};
    backCover = null;
    playingCards = new Map(cards.map(card => [card.id,card]));
    collectServices=g===GAME.collect ? new Map(cards.filter(card=>card.hasServiceIcon).map(card=>[card.service,card.page])) : null;
    const engine = tableEngine({cards,areaOrder:populatedAreas,game:playingGame,rule:DATA.offers[g],
      shared:DATA.shared,seeded,fingerprint:DATA.fingerprint});
    const keeper = options.keeper ?? checkpoints;
    previousView = null;
    holdTurnLight = false;
    playing = playSession({engine,keeper,preferences:options.keeper ? undefined : preferences,
      history:options.keeper ? undefined : history,areaOf:id=>playingCards.get(id).area,now:() => performance.now(),opening:() => ({
      seed:crypto.getRandomValues(new Uint32Array(1))[0],tableId:crypto.randomUUID()
    }),paint:paintPlaying,...options});
    return engine;
  }
  async function openPlayReview(gameId) {
    if(address.has(PARAM.end)!==address.has(PARAM.outcome)) return false;
    const data = await part('review-'+gameId);
    const group=typeof data==='string' ? await readPackedJson(data) : data;
    const params = new URLSearchParams(address);
    params.delete(PARAM.at);
    if (params.get(PARAM.state) !== STATE_LATE) params.delete(PARAM.card);
    const reviewKeys = new Set(Object.values(PARAM));
    for (const key of new Set(params.keys())) if (!reviewKeys.has(key)) params.delete(key);
    for (const key of [PARAM.sound,PARAM.notice,PARAM.dialog,PARAM.ceremony]) params.delete(key);
    if (params.get(PARAM.game) === GAME_LAST_CARD && !params.has(PARAM.outcome)) params.delete(PARAM.game);
    params.sort();
    const entry = Object.entries(group.positions).find(([query]) => {
      const keys = new URLSearchParams(query);
      keys.sort();
      return keys.toString() === params.toString();
    });
    if (!entry) return false;
    const t = structuredClone(Object.fromEntries(Object.entries(entry[1]).map(([key,i]) => [key,group.fields[key][i]])));
    await Promise.all([loadTable(t.game),loadDecks(t.areas),loadBoardViews()]);
    const keeper = {restore:() => ({table:t,events:[]}),commit:(_,applyMove) => applyMove(),
      start:(engine,draft,input) => engine.start(draft,input)};
    // A review clock stands at the printed instant until somebody acts on the table.
    let origin = null;
    const reviewNow = () => {
      if (origin === null) origin = performance.now();
      return (t.runningSince ?? 0)+performance.now()-origin;
    };
    const engine = makePlaying(t.game,t.areas,{keeper,now:reviewNow});
    boardDetail = {state:params.get(PARAM.state)};
    if (['back',COVER_SLEPT].includes(boardDetail.state)) backCover=boardDetail.state;
    if (!t.report && !engine.validate(t)) throw new Error('Invalid review '+entry[0]);
    playDraft = {game:t.game,seats:t.seats,names:t.seats.map(row=>t.playerNames[row.id] ?? ''),
      areas:t.areas,way:t.way,height:t.height,captionShown:showCardCaptions,answerSeconds:answerSecondsOf(t.answerMs),
      ...tableChoices(t)};
    table.dataset.seats = main.dataset.seats = String(t.seats.length);
    await playing.restore();
    if (boardDetail.state==='shuffle') previewShuffle(Number(address.get(PARAM.at) ?? 0));
    if (!t.report) {
      const critter = address.get(PARAM.critter);
      if (['owl',CREATURE_HEDGEHOG,CREATURE_MUSHROOM].includes(critter)) later(() => poke($('.c-'+critter,table)),ms('--hold-short'));
    }
    showReviewNotice();
    return true;
  }
  async function startPlaying(g,draft) {
    makePlaying(g,draft.areas,{captionShown:draft.captionShown});
    if (!validSetupPortraits(draft.seats)) {
      paintSetupPrompt('setup.blocked',word('setup.portraitTaken'));
      return;
    }
    await playing.start(draft);
    if (!playing.table || lostTable) return;
    playDraft = draft;
    guardPlayHistory();
    armPlayClock();
  }
  async function restorePlaying() {
    while (true) {
      const head=checkpoints.peek();
      if (head) {
        const restored=await restorePosition(head);
        if (restored.changed) continue;
        if (restored.table) return true;
      } else {
        const result=await checkpoints.restore(()=>false,null);
        if (result.changed) continue;
      }
      const home=await checkpoints.home(null,()=>preferences.reset());
      if (!home.events.length) {
        if (!lostGame) return false;
        const game = lostGame;
        lostGame = null;
        await replaceLostGame(game);
        return true;
      }
    }
  }

  async function restorePosition(head) {
    const gameId = head.game;
    const areas = populatedAreas.filter(id => Array.isArray(head?.areas) && head.areas.includes(id));
    await Promise.all([loadAnswerIndex(),loadDecks(areas),loadTable(gameId),loadBoardViews()]);
    const priorSetup=preferences.forTable(head.tableId);
    const engine=makePlaying(gameId,areas,{captionShown:priorSetup?.captionShown});
    const restored=await playing.restore(engine.validate,head);
    if (restored.table) {
      const t=restored.table;
      playDraft={game:t.game,seats:t.seats,names:preferences.read().names,
        height:t.height,captionShown:showCardCaptions,way:t.way,areas:t.areas,answerSeconds:answerSecondsOf(t.answerMs),
        ...tableChoices(t)};
      guardPlayHistory();
      armPlayClock();
      await resumeAfterRules();
    }
    return restored;
  }
  function armPlayClock() {
    window.clearInterval(playingClock);
    playingClock = window.setInterval(() => {
      if (playing?.table?.runningSince != null && !d.hidden) sendPlay('clock');
    }, ms('--second'));
  }
  function sendPlay(type,fields={}) {
    if (!playing?.table || playing.table.endReason || lostTable) return;
    if (motionBusy && type!==ABANDON && !COVER_ACTIONS.includes(type) && !(ANSWER_PRESSES.has(type) && !questionWindow.hidden && !questionWindow.getAnimations().length)) return;
    const action = playing.actions().find(a => a.type === type && Object.entries(fields).every(([k,v]) => a[k] === v));
    if (action) return playing.send(action).catch(showGameProblem);
  }
  function resumePlaying() {
    if (lostTable) { location.reload(); return; }
    const covers = playing.table.covers;
    if (reviewSetup && !d.hidden && covers.includes('away')) return sendPlay('visible');
    if (reviewSetup && covers.includes('sleep')) return sendPlay('wake');
    if (!covers.length) { table.dataset.cover = ''; return; }
    return sendPlay('resume');
  }
  async function visibilityMove() {
    if (lostTable) return;
    await playing.visibility(d.hidden).catch(showGameProblem);
    if (!d.hidden) await resumeAfterRules();
  }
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
  // A card already in the hand keeps its element, so a change of mode (a fan, then open) is one transition of that element's place.
  function paintHandCard(t,seat,id,playable,copyNumber,li = d.createElement('li')) {
    li.removeAttribute('class');
    li.dataset.card = li.dataset.recordId = id;
    li.style.setProperty('--laid-share',laidTiltShare(id));
    const card=t.cardPlaces ? t.cardPlaces[id] : playingCards.get(id);
    if (t.game===GAME_LAST_CARD || t.game===GAME.ladder) paintPhysicalCard(li,card,t,copyNumber);
    else if (t.game===GAME.collect) li.innerHTML=window.ForestBoards.collectFace(card,{service:collectServices.get(card.service),word,suitWord,escape:escapeHtml});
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
  function paintPlaySeats(t,receivingSeat,arrivals=[]) {
    positionHands(t,narrow.matches,receivingSeat);
    const copies = t.cardPlaces && t.game!==GAME.collect ? window.ForestBoards.lastCardCopyNumbers(Object.values(t.cardPlaces)) : null;
    const inTurn = receivingSeat ?? tableScene.signals.inTurn;
    const ranks = tableScene.standings;
    const playerNames=boardNames(t);
    const playable = new Map(tableScene.controls.map(control=>control.action).filter(a => ['play','choose','remove'].includes(a.type)).map(a=>[a.id,a]));
    const hasPlaces = ranks.some(row => row.place !== ranks[0].place);
    for (const row of t.seats) {
      const el = playSeat(row.id);
      const names = [playerNames[row.id]];
      $$(SEAT_NAME,el).forEach((b,i) => { if (names[i]) setName(b,names[i]); });
      $$(PORTRAIT_IMG,el).forEach((img,i) => { if (row.animals[i]) img.src = '../family/animals/'+row.animals[i]+'.svg'; });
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
        aim.innerHTML=window.ForestBoards.collectAim(rank.aimEntries,rank.matchedEntries,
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
  function focusTableAfterPlay(t,{action,handover}) {
    if (action==='resume' && (!questionWindow.hidden || tablePauseFocus && restoreTableFocus())) return;
    window.ForestBoards.focusAfterTableAction(t,{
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
