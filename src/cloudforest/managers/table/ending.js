  // The podium uses the same animals as the table, one figure on each stump.
  const FIG_RACCOON = { at: [34, 52], body: 'w-raccoon-body', arms: 'w-arms', up: 'w-arms-up', top: 60 };
  const FIG_BADGER = { at: [34, 52], body: 'w-badger-body', arms: 'w-arms', up: 'w-arms-up', top: 70 };
  const FIG_BEAR = { at: [34, 52], body: 'w-bear-body', arms: 'w-bear-arms', up: 'w-bear-arms-up', top: 62 };
  const FIG_FOX = { at: [34, 52], body: 'w-fox-body', arms: 'w-arms', up: 'w-arms-up', top: 55 };
  const FIG_FROG = { at: [34, 52], body: 'w-frog-body', arms: 'w-frog-arms', up: 'w-frog-arms-up', top: 72 };
  const FIG_HARE = { at: [34, 52], body: 'w-hare-body', arms: 'w-arms', up: 'w-arms-up', top: 54 };
  const FIG_OWL = { at: [34, 52], body: 'w-owl-body', arms: 'w-owl-arms', up: 'w-owl-arms-up', top: 58 };
  const FIG_HEDGEHOG = { at: [32, 108], body: '', arms: 'w-hedgehog-arms', up: 'w-hedgehog-arms-up', top: 113 };
  const FIG_HERON = { at: [26, 52], body: '', arms: 'w-heron-arms', up: 'w-heron-arms-up', top: 72 };
  const FIG_SNAIL = { at: [34, 122], body: '', arms: 'w-snail-arms', up: 'w-snail-arms-up', top: 138 };
  const WHOLE = { raccoon: FIG_RACCOON, badger: FIG_BADGER, bear: FIG_BEAR, fox: FIG_FOX, frog: FIG_FROG, hare: FIG_HARE, owl: FIG_OWL, hedgehog: FIG_HEDGEHOG, heron: FIG_HERON, snail: FIG_SNAIL };
  const STUMP_HEIGHTS = [120,84,60,40];
  const STUMP_TOP = 188;
  const STUMP_WIDTH = 140;
  const STUMP_SHADOW = 6;
  const STUMP_X = 14, STUMP_FACE = 112, STUMP_CENTRE = 70, STUMP_RADIUS = 56;
  const RING_OUT = 40, RING_IN = 22, STAR_OFFSET = 16;
  const FIREFLIES = {y1:130,x2:122,y2:116,y3:88,x4:128,y4:76};
  const THREE_WINNERS = 3, FOUR_WINNERS = 4;
  // Beats use tenths of a second so CSS and the sound cue share the same family duration.
  const TWO_PLACES_AWARDS = [0,14,32,44];
  const THREE_PLACES_AWARDS = [0,10,20,36,46];
  const FOUR_PLACES_AWARDS = [0,9,19,28,42,50];
  const AWARD_TIMINGS = [null,null,TWO_PLACES_AWARDS,THREE_PLACES_AWARDS,FOUR_PLACES_AWARDS];
  const SHARED_SECOND_AWARDS = [0,9,19,36,48];
  const SOLO_AWARDS_WAVE = 8;
  let endDrawings, awardFinish, awardCheer;

  function fillDrawing(name, slots) {
    return endDrawings[name].replace(/\{\{(\w+)\}\}/g, (_, key) => slots[key]);
  }

  function endFigure(animal, place, first) {
    const figure = WHOLE[animal];
    const height = STUMP_HEIGHTS[place - 1];
    const [x,y] = figure.at;
    const part = (id, cls = '') => id ? fillDrawing('place-use',{id,cls:cls ? ' class="'+cls+'"' : ''}) : '';
    const stump = fillDrawing('place-stump',{x:STUMP_X,w:STUMP_FACE,h:height,cx:STUMP_CENTRE,rx:STUMP_RADIUS,top:STUMP_TOP,
      shadow:STUMP_SHADOW,ringOut:RING_OUT,ringIn:RING_IN});
    const arms = first ? part(figure.arms,'end-arms-down')+part(figure.up,'end-arms-up') : part(figure.arms);
    const head = fillDrawing('place-head',{x,y,head:part('w-'+animal+'-head'),
      arms:figure.body ? '' : arms,eyes:part('w-'+animal+'-eyes')});
    const star = first ? fillDrawing('place-star',{x:STUMP_CENTRE,y:figure.top-STAR_OFFSET}) : '';
    const flies = first ? fillDrawing('place-fireflies',FIREFLIES) : '';
    const body = figure.body ? part(figure.body)+arms : '';
    const animalDrawing = fillDrawing('place-animal',{animal,body,head});
    return '<svg class="end-figure" aria-hidden="true" viewBox="0 0 '+STUMP_WIDTH+' '+(STUMP_TOP+height+STUMP_SHADOW)+'">'+
      stump+animalDrawing+star+flies+'</svg>';
  }

  function endPortrait(animal) {
    const image = playElement('img','end-portrait');
    image.src = '../family/animals/'+animal+'.svg';
    image.alt = '';
    return image;
  }

  function paintEndSeat(seat, group, unit, beat) {
    const item = playElement('li','end-seat');
    Object.assign(item.dataset,{seat:seat.id,animal:seat.animal,place:group.place,score:seat.score,right:seat.right});
    if (beat) {
      item.style.setProperty('--award-at',beat.at);
      item.style.setProperty('--award-length',beat.length);
    }
    const stump=tableScene.stumps.find(row=>row.seat===seat.id);
    item.toggleAttribute('data-cheers',stump.animated);
    item.innerHTML = endFigure(seat.animal,stump.place,stump.animated);
    const details = playElement('div','end-seat-details');
    if (group.badge) {
      const label=placeLabel(group.place,group.seats.length > 1);
      details.append(playElement('span','vh',label));
    }
    const totals=playElement('span','end-seat-totals');
    if (seat.showsRight) totals.append(playElement('span','end-seat-right',word('score.answerTotal',{count:seat.right,result:word('score.right')})));
    totals.append(
      playElement('span','end-seat-missed',word('end.missedTotal',{count:seat.missed})),
      playElement('span','end-seat-time',word('end.seatTime',{time:tableClock(seat.turnMs)})));
    details.append(playElement('b','end-seat-name',seat.name),
      playElement('span','end-seat-score',word('score.'+unit,{count:seat.score},seat.score)),totals);
    item.append(details);
    return item;
  }

  function paintEndGroup(group, unit, split, beat, slots) {
    const item = playElement('div','end-place');
    item.dataset.place = group.place;
    if (split) {
      item.dataset.sharedSecond='';
      item.style.setProperty('--first-shared-slot',Math.min(...slots));
      item.style.setProperty('--last-shared-edge',Math.max(...slots)+1);
    }
    item.style.setProperty('--end-seats',group.seats.length);
    if (group.badge) {
      const badge = playElement('span','end-place-badge',placeLabel(group.place,group.seats.length > 1));
      badge.setAttribute('aria-hidden','true');
      item.append(badge);
    }
    const seats = playElement('ol','end-seat-list');
    seats.setAttribute('role','list');
    if (!split && slots.length) item.style.setProperty('--award-slot',slots[0]);
    seats.replaceChildren(...group.seats.map((seat,index) => {
      const entry = paintEndSeat(seat,group,unit,beat);
      if (split) entry.style.setProperty('--award-slot',slots[index]);
      return entry;
    }));
    item.prepend(seats);
    return item;
  }

  function answerLinks(card) {
    return answerSourceRow(card,{word,knowsWord,escape:escapeHtml,render:renderSourceLinks});
  }

  function paintEndMiss(miss) {
    const card = playingCards.get(miss.id);
    if (!card) throw new Error('No missed card ' + miss.id);
    const item = playElement('li','end-miss');
    Object.assign(item.dataset,{card:miss.id,seat:miss.seat});
    const heading = playElement('header','end-miss-head');
    const suit = cardSuit(card);
    const rank = playElement('span','end-rank',card.rank);
    rank.dataset.suit = suit;
    rank.insertAdjacentHTML('beforeend','<svg class="sign" aria-hidden="true"><use href="#s-'+suit+'"></use></svg>');
    rank.append(playElement('span','vh',word('kind.'+card.kind)));
    heading.append(rank);
    heading.insertAdjacentHTML('beforeend',card.page.tile);
    heading.append(playElement('b','',card.page.service));
    const by = playElement('p','end-miss-by',word(miss.count>1 ? 'end.missedByMultiple' : 'end.missedBy',{name:miss.name,count:miss.count}));
    by.prepend(endPortrait(miss.animal));
    const {ask,clue} = card.page.prompt;
    const answer = playElement('p','end-miss-answer',word('verdict.answer'));
    answer.append(playElement('b','',card.right.map(id => cardChoiceLabel(card,id)).join(word('question.mark'))));
    item.append(heading,by,playElement('p','end-miss-question',[ask,clue].filter(Boolean).join(' ')),answer);
    item.insertAdjacentHTML('beforeend',answerLinks(card));
    return item;
  }

  function finishEndCeremony() {
    end.classList.remove('end-animated');
    if (awardFinish !== undefined) window.clearTimeout(awardFinish);
    if (awardCheer !== undefined) window.clearTimeout(awardCheer);
    awardFinish = awardCheer = undefined;
  }

  function endAwardTiming(groups) {
    // When a place is shared, its seats take their cue together.
    const sharedSecond = groups.length===THREE_WINNERS && groups[1].seats.length===2 && groups[2].place===FOUR_WINNERS;
    if (sharedSecond) return SHARED_SECOND_AWARDS;
    if (groups.length>1) return AWARD_TIMINGS[groups.length];
    const finish = DATA.shared.awards.durationMs / ms('--award-unit');
    return [0,finish-SOLO_AWARDS_WAVE,finish];
  }

  function startEndCeremony(timing, placeCount, hasWinner) {
    const [allAt, finish] = timing.slice(placeCount);
    end.style.setProperty('--award-all-at',allAt);
    end.style.setProperty('--award-all-length',finish-allAt);
    const unit = ms('--award-unit');
    const duration = narrow.matches ? ms('--winner-moment') : finish * unit;
    const cheerAt = narrow.matches ? 0 : timing[placeCount-1] * unit;
    void end.offsetWidth;
    end.classList.add('end-animated');
    awardFinish = window.setTimeout(finishEndCeremony,duration);
    if (hasWinner) awardCheer = window.setTimeout(()=>{
      if (main.dataset.screen==='end') play('win');
    },cheerAt);
  }

  async function showPlayReport(tablePosition, animateEnd = true, retrying = false) {
    const names = Object.fromEntries(tablePosition.seats.map(row => [row.id,playName(row.id)]));
    const result = readEnding(tablePosition,names);
    if (!result) return;
    if (!end) {
      try { await loadEnd(); }
      catch (error) {
        if (retrying) throw error;
        const retry = () => showPlayReport(tablePosition, animateEnd, true);
        showPartError(error, showPlayReport, retry);
        return;
      }
    }
    const {groups,unit,winners,heading,misses,awardColumns,activeMs,completedTurns} = result;
    $('.end-time',end).textContent=word('end.activeTime',{time:tableClock(activeMs)});
    const turns=$('.end-turns',end);
    if (turns) turns.textContent=word('end.turns',{count:completedTurns},completedTurns);
    const leaders=groups[0].seats;
    const endingPrompt=tableScene.endOwl;
    const {name,score}=leaders[0];
    $('.end-owl',end).replaceChildren(...owlLineParts(tablePosition,endingPrompt,{name,score},leaders[0].id));
    const winner = $('.end-winner',end);
    winner.textContent = word(heading.key,heading.fields);
    winner.hidden = false;
    $('.end-game',end).textContent = gameName(tablePosition.game);
    const places = $('.end-places',end);
    const timing = animateEnd ? endAwardTiming(groups) : null;
    places.toggleAttribute('data-one-winner',leaders.length===1);
    places.style.setProperty('--award-columns',awardColumns);
    places.replaceChildren(...groups.map((group,index) => {
      const beatIndex = groups.length - index - 1;
      const beat = timing && {at:timing[beatIndex],length:timing[beatIndex+1]-timing[beatIndex]};
      return paintEndGroup(group,unit,group.split,beat,group.slots);
    }));
    $('.end-misses',end).hidden = misses.length === 0;
    $('.missed',end).replaceChildren(...misses.map(paintEndMiss));
    d.getElementById(END_AGAIN).onclick = event => { event.preventDefault(); replayPosition().catch(error => showPartError(error, replayPosition, replayPosition)); };
    d.getElementById(END_OTHER).onclick = event => { event.preventDefault(); returnToGameChoice().catch(showGameProblem); };
    end.hidden = false;
    end.dataset.engine = tablePosition.game;
    end.dataset.game = tablePosition.game;
    end.dataset.seats = tablePosition.seats.length;
    finishEndCeremony();
    main.dataset.screen = 'end';
    if (timing) startEndCeremony(timing,groups.length,winners.length>0);
    window.scrollTo({top:0,behavior:'instant'});
    focusPlay(d.getElementById(END_HEADING));
  }
