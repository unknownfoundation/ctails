// Render the presentation entry without drawing a new prompt.
  const TABLE_OWL='.owl-prompt';
  // the marks a name can be followed by in an owl line
  const OWL_NAME_MARK=/^[,.;:!?]/;
  let spokenPrompt;
  function owlTemplate(prompt,fields) {
    return DATA.shared.owlVariants[prompt.key][prompt.index].replace('{detail}',()=>fields.detail ?? '');
  }
  function owlText(prompt,fields) {
    return owlTemplate(prompt,fields).replace(/\{(\w+)\}/g,(_,key)=>fields[key] ?? '').trim();
  }
  function owlPortrait(t,actor) {
    const portrait = playElement('img','owl-actor');
    portrait.src = '../family/animals/'+t.seats.find(seat=>seat.id===actor).animals[0]+'.svg';
    portrait.alt = '';
    return portrait;
  }
  // a portrait stands where a name stands, so it keeps the mark that follows the name, in one piece with it
  function portraitWithMark(portrait,text) {
    const mark=text.match(OWL_NAME_MARK)?.[0];
    if (!mark) return [portrait,text];
    const seat=playElement('span','owl-seat');
    seat.append(portrait,mark);
    return [seat,text.slice(mark.length)];
  }
  // a whole owl line with the seat's portrait where its name stands in the words, so every line shows the seat the same way: by its animal
  function owlLineParts(t,prompt,fields,actor) {
    const template=owlTemplate(prompt,fields);
    const seats={name:actor,answerer:t.question?.seats[0] ?? actor};
    const parts=[];
    let seat=null;
    for (const part of template.split(/(\{(?:name|answerer)\})/)) {
      const slot=part.slice(1,-1);
      if (Object.hasOwn(seats,slot) && part==='{'+slot+'}') {
        if (seat) parts.push(seat);
        seat=owlPortrait(t,seats[slot]);
        seat.alt=fields[slot] ?? '';
        continue;
      }
      let words=part.replace(/\{(\w+)\}/g,(_,key)=>fields[key] ?? '');
      if (seat) { [seat,words]=portraitWithMark(seat,words); parts.push(seat); seat=null; }
      if (words.trim()) parts.push(playElement('span','owl-words',words));
    }
    if (seat) parts.push(seat);
    return parts;
  }
  function paintShortOwl(t,prompt,{suit,actor,joker,fields}) {
    const line=$(SHORT_OWL_LINE,table);
    const key=prompt.fields.shortKey;
    const namesSeat=/\{(?:name|answerer)\}/.test(owlTemplate(prompt,fields));
    const variants=namesSeat && key && DATA.owlBoardLines['table.'+key];
    // a line with no short form of its own is shown whole, in the same line and with the same portrait, so every owl line reads alike
    if (!variants) { line.replaceChildren(...owlLineParts(t,prompt,fields,actor)); return; }
    const [before,after]=variants[prompt.fields.shortVariant].split('{mark}');
    const [seat,opening] = portraitWithMark(owlPortrait(t,actor),before);
    const words = playElement('span','owl-words owl-short-words',opening);
    if (suit && (after!==undefined || t.question)) {
      const sign=$('.suits [data-suit="'+CSS.escape(suit)+'"] .sign',table).cloneNode(true);
      sign.setAttribute('class','suit-sign');
      sign.dataset.suit=suit;
      sign.removeAttribute('aria-hidden');
      sign.setAttribute('role','img');
      sign.setAttribute('aria-label',word(suitWord(suit)));
      words.append(sign,after ?? '');
    }
    line.replaceChildren(seat,words);
    if (joker && key==='choose' && !t.question) {
      const row = $$(HAND_LI,playSeat(actor)).find(row=>row.dataset.card===joker);
      const mark = $('.art',cardOf(row)).cloneNode(true);
      mark.classList.replace('art','owl-joker');
      line.append(mark);
    }
  }
  function paintTableOwl(t,actions,action,focused) {
    const names=boardNames(t);
    const actor=tableScene.owl.fields.seat;
    const suit=t.lastCard?.followSuit;
    const card=t.question && playingCards.get(t.question.id);
    const standings=tableScene.plates[actor];
    let detail='', flashScore='', joker, rung;
    if (suit) {
      const drawnForFit=t.takenThisTurn;
      joker=actions.find(a=>a.type==='play' && t.cardPlaces[a.id].kind===LAST_CARD_JOKER)?.id;
      const judged=t.question?.judged && t.results.at(-1);
      const extra=[];
      const effect=t.question ? questionCardEffect(t,judged?.outcome) : null;
      if (joker) extra.push(word('owl.detail.joker'));
      if (effect?.kind==='penalty') {
        extra.push(word(effect.count?'owl.detail.missDraw':'owl.detail.noPenalty',{count:effect.count}));
      } else if (effect) {
        extra.push(word('card.effect.'+effect.kind,{count:effect.count},effect.count));
      }
      if (drawnForFit) extra.push(word('owl.detail.drawnForFit',{count:drawnForFit},drawnForFit));
      detail=[word('owl.detail.suit',{suit:word(suitWord(suit))}),...extra].join(' ');
    }
    if (t.game===GAME.ladder) {
      rung=word('owl.detail.rung',{count:standings.keys[0]});
      const result=t.question?.judged ? t.results.at(-1) : null;
      if (result) {
        const count=Math.abs(result.delta);
        const key=result.delta>0 ? 'up' : result.delta<0 ? 'down' : 'stay';
        detail=word('ladder.verdict.'+key,{count,rung},count);
      } else if (t.question) {
        const count=readScheduledGames().ladderWeight(t.cardPlaces[t.question.placeId],t.rules.game);
        detail=word('ladder.stakes',{count,rung},count);
      } else if (tableScene.owl.key==='choose') {
        const cardId=tableScene.owl.fields.focusedCard;
        const choice=actions.find(action=>action.type==='play' && action.id===cardId);
        const count=t.takenThisTurn;
        let movement='';
        if (choice) {
          const weight=readScheduledGames().ladderWeight(t.cardPlaces[choice.id],t.rules.game);
          movement=word('ladder.stakes',{count:weight,rung},weight);
        }
        const receipt=count ? word('ladder.drawReceipt',{name:'{name}',count},count) : '';
        detail=[word('ladder.choose',{detail:movement}),receipt].filter(Boolean).join(' ');
      }
    }
    if (t.game===GAME.flash && card) {
      const result=t.question.judged ? t.results.at(-1) : null;
      if (result) flashScore=word('owl.detail.flashScore',{change:result.delta>0 ? '+'+result.delta : result.delta});
      else detail=word('owl.detail.points',{count:readScheduledGames().flashPoints(card,t.rules.game)});
    }
    if (t.game===GAME.collect && t.phase==='ready') detail=word('owl.detail.source');
    const prompt=tableScene.owl;
    const fields={name:names[actor],answerer:names[t.question?.seats[0] ?? actor],detail,flashScore};
    const line=owlText(prompt,fields);
    const tablePrompt=$(TABLE_OWL,table);
    tablePrompt.textContent=line;
    if (tablePrompt.parentElement?.classList.contains('table-speech')) paintShortOwl(t,prompt,{suit,actor,joker,fields});
    if (!t.covers.length && action!=='focus' && line!==spokenPrompt) {
      spokenPrompt = line;
      showTableSpeech();
    }
  }
  function showTableSpeech() {
    const speech = $('.table-speech',table);
    speech.getAnimations().forEach(animation=>animation.cancel());
    const duration = ms('--table-speech-time');
    const hold = 1 - ms('--dur-light') / duration;
    speech.animate([{opacity:1},{opacity:1,offset:hold},{opacity:0}],{duration,fill:'forwards'});
    if (soundOn) play('critter');
  }
  function paintDealOwl(t) {
    const prompt=tableScene.dealOwl;
    spokenPrompt = owlText(prompt,{name:boardNames(t)[t.starter]});
    $(TABLE_OWL,table).textContent=spokenPrompt;
    $(SHORT_OWL_LINE,table).replaceChildren(...owlLineParts(t,prompt,{},t.starter));
    showTableSpeech();
  }
