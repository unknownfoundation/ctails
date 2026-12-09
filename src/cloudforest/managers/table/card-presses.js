// A lifted hand card stays readable until the next press.
  function lowerLiftedCards() {
    $$(LIFTED_CARDS,table).forEach(card => card.classList.remove('picked'));
  }
  onFamilyLayer(() => {
    if (questionWindow && !questionWindow.hidden) { sendPlay('pause'); return true; }
    if ($(LIFTED_CARDS,table)) { lowerLiftedCards(); return true; }
    return toggleTablePause();
  });
  // Escape can resume the pause while keeping a required suit choice in place.
  function toggleTablePause() {
    const covers = playing?.table?.covers;
    if (!covers || playing.table.endReason || table.hidden) return false;
    if (!covers.length) {
      if (playing.table.phase === 'suit') return false;
      rememberTableFocus(pauseB);
      sendPlay('pause');
      return true;
    }
    resumePlaying();
    return true;
  }
  d.addEventListener('click', function (e) {
    if (!e.target.closest(PICK)) lowerLiftedCards();
  });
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
