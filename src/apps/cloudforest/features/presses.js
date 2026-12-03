// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
  // ---------- taps on the board ----------
  // the cards of the player to move: a lifted card is played; a lowered one refuses and stays.
  // With touch the first tap lifts the card to a readable size and the second plays it.
  function cardOf(row) { return $(CARD,row); }
  function cardName(card) {
    if (card.matches('.collect-face,.last-card-face')) return card.getAttribute('aria-label');
    const rank = $(CARD_RANK, card).textContent.trim();
    const caption = $(CARD_CAPTION, card)?.textContent.trim();
    return spokenCardName(rank,card.dataset.kind,caption);
  }
  function spokenCardName(rank,kind,caption) {
    const card = word('announce.card',{rank,kind:word('kind.'+kind)});
    return word('announce.cardCaption',{card,caption});
  }
  function lowerLiftedCards() {
    $$(LIFTED_CARDS,table).forEach(card => card.classList.remove('picked'));
  }
  onFamilyLayer(() => {
    if (questionWindow && !questionWindow.hidden) { sendPlay('pause'); return true; }
    if ($(LIFTED_CARDS,table)) { lowerLiftedCards(); return true; }
    return toggleTablePause();
  });
  // Escape with nothing open over the table pauses it, and from the pause plays on; a window over it closes first
  function toggleTablePause() {
    const covers = playing?.table?.covers;
    if (!covers || playing.table.endReason || table.hidden) return false;
    const cover = topPlayCover(covers);
    if (cover === null) {
      if (playing.table.phase === 'suit') return false;
      rememberTableFocus(pauseB);
      sendPlay('pause');
      return true;
    }
    if (cover !== 'pause') return false;
    resumePlaying();
    return true;
  }
  d.addEventListener('click', function (e) {
    if (!e.target.closest(PICK)) lowerLiftedCards();
  });
  function poke(creature) {
    if (creature.classList.contains('act')) return false;
    creature.classList.add('act');
    const drawing = $(creature.classList.contains('c-hedgehog') ? '.h-ball' : '.c-body', creature);
    const movement = drawing.getAnimations().find(animation => animation instanceof CSSAnimation);
    const finish = () => creature.classList.remove('act');
    if (movement) movement.finished.then(finish, finish);
    else finish();
    return true;
  }
  function bindCreatures() {
    $$(CRITTER, table).forEach(function (creature) {
      creature.addEventListener('click', function () {
        if (!poke(creature)) return;
        if (creature.classList.contains('c-owl')) showTableSpeech();
        else if (soundOn) play('critter');
      });
    });
  }


  onFamilyMainAction(() => {
    if (end?.classList.contains('end-animated')) return finishEndCeremony;
    if (main.dataset.screen === 'end') return document.getElementById(END_AGAIN);
    if (pauseShown) return resumePlaying;
    if (questionWindow && !questionWindow.hidden) {
      return $$('.show-ans, .confirm, [data-g-go="next"]',questionWindow).find(visiblePlayTarget);
    }
    if (playing?.table?.game===GAME.collect) return $$('.g-collect button[data-move]',table).find(visiblePlayTarget);
    return null;
  });
