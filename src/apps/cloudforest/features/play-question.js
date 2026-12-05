// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
  // The panel stays mounted while the engine changes what is on the card.
  let questionWindow, questionTimer, questionPhase, questionFocus = null;
  let questionScroll = 0, coveredQuestionFocus = null;
  function playElement(tag,cls,text) {
    const element = d.createElement(tag);
    element.className = cls;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function closeQuestionWindow(covered = false) {
    if (!questionWindow || questionWindow.hidden) return;
    if (covered) coveredQuestionFocus = questionFocus;
    questionScroll = $(QUESTION_BODY,questionWindow).scrollTop;
    questionWindow.close();
    questionWindow.hidden = true;
    holdTable();
  }
  // What the question's window or the pause's cover lies over takes no press and no focus; the table's three buttons,
  // the window and the cover stay live above them.
  function holdTable() {
    const questionOpen=Boolean(questionWindow && !questionWindow.hidden);
    const held=questionOpen || Boolean(table.dataset.cover) || table.dataset.state==='suit';
    table.toggleAttribute('data-question-open',questionOpen);
    for (const part of $$('.ft,.skip')) part.inert=held;
    for (const part of table.children) {
      const followCue=questionOpen && part.matches(TABLE_OWL_GROUP);
      part.inert=held && !part.matches(LIVE_TABLE_PARTS) && !followCue;
      if (part.matches(SUIT_WINDOW)) part.toggleAttribute('data-window-open',table.dataset.state==='suit' && !table.dataset.cover);
      if (part.matches(TABLE_OWL_GROUP)) $('button',part).disabled=held;
    }
  }
  function paintQuestionContents(game,view) {
    if (!questionWindow.hidden) questionScroll = $(QUESTION_BODY,questionWindow).scrollTop;
    questionWindow.dataset.game = game;
    questionWindow.toggleAttribute('data-revealed',view.revealed);
    const panel = $(QUESTION_PANEL,questionWindow);
    for (const field of ['suit','band']) {
      if (view[field]===null) delete panel.dataset[field];
      else panel.dataset[field]=view[field];
    }
    panel.dataset.card = view.card;
    $('.question-context',panel).innerHTML = view.header;
    const timer = $('.question-timer',panel);
    if (view.timed !== Boolean(timer.firstElementChild)) timer.innerHTML = view.timed ? questionTimer : '';
    $('.question-content',panel).innerHTML = view.body;
    $('.question-actions',panel).innerHTML = view.actions;
  }
  function paintQuestionAttribution(t,actor) {
    const seat = t.question.seats.length === 1 ? playSeat(t.question.seats[0]) : null;
    const portraits = $('.question-portraits',questionWindow);
    portraits.replaceChildren(...(seat ? $$('.portrait',seat)
      .map(el => el.cloneNode(true)) : []));
    const turn = $('.question-turn',questionWindow);
    const announcement = actor ? word('announce.turn',{name:nameOf(actor)}) : '';
    if (turn.textContent !== announcement) turn.textContent = announcement;
  }
  function openQuestionWindow() {
    if (!questionWindow.hidden) return;
    questionWindow.hidden = false;
    questionWindow.show();
    holdTable();
  }
  function questionControlIdentity(control) {
    if (control.matches('a[href]')) return 'link:'+control.href;
    const label = control.getAttribute('aria-label');
    if (label) return JSON.stringify([control.closest('[data-p]')?.dataset.p ?? null,label]);
    return control.dataset.move ?? null;
  }
  function restoreQuestionFocus(phase, priorFocus = questionFocus) {
    const identity = coveredQuestionFocus ?? priorFocus;
    coveredQuestionFocus = null;
    const changed = questionPhase !== phase;
    questionPhase = phase;
    if (changed) questionFocus = null;
    $(QUESTION_BODY,questionWindow).scrollTop = changed ? 0 : questionScroll;
    const target = changed || identity === null ? null : $$(QUESTION_CONTROLS,questionWindow)
      .find(control => !control.disabled && questionControlIdentity(control) === identity);
    if (target) focusPlay(target);
    else focusQuiet(d.getElementById(QUESTION_HEADING));
  }
  d.addEventListener('focusin',event => {
    if (event.target.closest?.(QUESTION_PANEL)) {
      const identity = questionControlIdentity(event.target);
      if (identity !== null) questionFocus = identity;
    }
  });
  d.addEventListener('pointerdown',event => recordPointerPause(event),true);
  d.addEventListener('click',event => {
      if (!playing?.table || playing.table.endReason || main.dataset.screen !== 'play') return;
      const home = event.target.closest('.fam-forest');
      if (home && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        return confirmEndGame();
      }
      const rules = event.target.closest('#'+RULES_OPEN+','+PAUSE_RULES);
      if (rules && !reviewing && event.button===0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        openRulesFromTable(rules.href).catch(showGameProblem);
        return;
      }
      if (event.target.closest('#family-notices') || !event.target.closest('#table,#question-window')) return;
      const control = event.target.closest('button,a,.choice-item');
      if (!control || control.closest(CRITTER) || control.closest(PAUSE_ART)) return;
      if (control.matches('a') && !control.closest(LEAVE_DIALOG)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      if (control.closest(LEAVE_DIALOG)) {
        if (control.matches('.btn-leave')) return sendPlay(ABANDON);
        if (control.matches('[data-go="replay"]')) return restartFromConfirmation(control).catch(showGameProblem);
      }
      if (control.matches(PAUSE_CONTROLS)) {
        if (table.dataset.cover) return resumePlaying();
        rememberTableFocus(control,event);
        return sendPlay('pause');
      }
      if (control.id === END_GAME) return confirmEndGame();
      if (control.matches(PAUSE_END)) return sendPlay(ABANDON);
      if (table.dataset.cover || motionBusy && !control.closest(QUESTION_PANEL)) return;
      if (control.id === DRAW_CARD) {
        const draw = tableScene.controls.find(({action})=>action.type==='draw')?.action;
        if (draw) return sendPlay(draw.type,{seat:draw.seat});
        return;
      }
      if (control.matches(HAND_TOGGLE)) return toggleWaitingHand(control);
      if (control.matches(CHOICE_ITEM) && String(window.getSelection())) return;
      const button = control.matches(CHOICE_ITEM) ? $('button',control) : control;
      if (control.matches(CHOICE_ITEM)) focusQuiet(button);
      if (button.matches(PICK)) {
        const row=button.closest(HAND_LI) ?? button.closest(FLASH_PLACES);
        if (row) {
          const action=tableScene.controls.find(control=>control.target===row.dataset.card)?.action;
          return pressTableCard(button,event,row,action);
        }
      }
      if (button.dataset.move) return pressBoardControl(button);
      if (button.matches(SUITS_BUTTON)) return sendPlay('nameSuit',{suit:button.dataset.suit});
  },true);
  function pressTableCard(button,event,row,action) {
    const decision=handPress({legal:!!action,touch:event.pointerType === 'touch',revealed:row.classList.contains('picked')});
    if (decision==='ignore') return;
    lowerLiftedCards();
    if (decision==='reveal') {
      row.classList.add('picked');
      focusQuiet(button);
      play('pick');
      tell(word('announce.lifted',{card:button.getAttribute('aria-label') ?? cardName($(CARD,button))}));
      return;
    }
    const {type,...fields}=action;
    return sendPlay(type,fields);
  }
  function paintTableCard(container,card) {
    container.innerHTML=card?.face ?? '';
    if (!showCardCaptions) $(CARD_CAPTION,container)?.remove();
  }
  function paintPhysicalCard(container,place,t,copyNumber,followMark) {
    container.innerHTML=place ? window.ForestBoards.lastCardFace({...place,caption:tableScene.captions[place.id]},{deck:t.rules.shared.deck,rule:t.rules.game,
      copyNumber,followMark,showEffects:t.game===GAME_LAST_CARD,again:t.seats.length===2,
      areaName:showCardCaptions ? areaChips.find(chip=>chip.dataset.area===tableScene.captions[place.id])?.querySelector(FIELD_MARK)?.textContent : null,
      word,suitWord,escape:escapeHtml}) : '';
  }
  function paintPile(t) {
    const pile=tableScene.pile.at(-1);
    const lastCardPile=$(PILE,table);
    const copies = !t.collect && pile && window.ForestBoards.lastCardCopyNumbers(Object.values(t.cardPlaces));
    const top=$(TOP_CARD,lastCardPile);
    for(const layer of $$('.pile-layer',lastCardPile)) layer.remove();
    for(const id of tableScene.pile){
      const layer=id===pile?top:playElement('span','pile-layer');
      if(layer!==top) {
        layer.setAttribute('aria-hidden','true');
        top.before(layer);
      }
      layer.dataset.card=id;
      const place=t.cardPlaces[id];
      if(t.collect) layer.innerHTML=window.ForestBoards.collectFace(place,{service:collectServices.get(place.service),word,suitWord,escape:escapeHtml});
      else paintPhysicalCard(layer,place,t,copies?.get(id),id===pile?tableScene.followMark:null);
    }
    if(!pile){top.replaceChildren();delete top.dataset.card;}
    if (pile) {
      lastCardPile.setAttribute('role','img');
      lastCardPile.setAttribute('aria-label',top.querySelector(CARD).getAttribute('aria-label') ?? top.textContent);
    } else {
      lastCardPile.removeAttribute('role');
      lastCardPile.removeAttribute('aria-label');
    }
    if (t.phase==='suit') $('#ns-h',table).textContent=word('heap.nameSuit',{name:boardNames(t)[t.turnSeat]});
    $$(SUITS_BUTTON,table).forEach(button=>{
      button.disabled=!tableScene.controls.some(({action})=>action.type==='nameSuit' && action.suit===button.dataset.suit);
    });
  }
