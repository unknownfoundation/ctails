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
  function restoreTableDraft(t,names) {
    return {game:t.game,seats:t.seats,names,height:t.height,captionShown:showCardCaptions,way:t.way,areas:t.areas,
      answerSeconds:answerSecondsOf(t.answerMs),...tableChoices(t)};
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
    playingGame = g===GAME.collect ? collectGame : readScheduledGames()[g];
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
    const engine = createTableEngine({cards,areaOrder:populatedAreas,game:playingGame,rule:DATA.offers[g],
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
  function findAddressedReview(group) {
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
    if (!entry) return null;
    const t = structuredClone(Object.fromEntries(Object.entries(entry[1]).map(([key,i]) => [key,group.fields[key][i]])));
    return {entry,params,t};
  }
  async function openPlayReview(gameId) {
    if(address.has(PARAM.end)!==address.has(PARAM.outcome)) return false;
    const data = await part('review-'+gameId);
    const group=typeof data==='string' ? await readPackedJson(data) : data;
    const position = findAddressedReview(group);
    if (!position) return false;
    const {entry,params,t}=position;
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
    playDraft = restoreTableDraft(t,t.seats.map(row=>t.playerNames[row.id] ?? ''));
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
      playDraft=restoreTableDraft(t,preferences.read().names);
      guardPlayHistory();
      armPlayClock();
      await resumeAfterRules();
    }
    return restored;
  }
