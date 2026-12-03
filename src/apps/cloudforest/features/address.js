  // Load the addressed screen before applying its seats, state, focus and motion.
  var TABS_NOTICE = 'notice-tabs';
  function isKnownGame(game) { return DATA.games.includes(game); }
  function dropUnknownGames() {
    const invalid = [PARAM.game].filter(key => address.has(key) && !isKnownGame(address.get(key)));
    if (!invalid.length) return;
    for (const key of invalid) address.delete(key);
    const query = address.toString();
    window.history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
  }
  function showReviewNotice() {
    const requested=address.get(PARAM.notice);
    if(requested==='1') showLostGame();
    if(requested==='unavailable') d.getElementById(STORE_NOTICE).hidden=false;
    if(requested==='tabs') d.getElementById(TABS_NOTICE).hidden=false;
  }
  async function openAddress() {
    dropUnknownGames();
    var screen = address.get(PARAM.screen), asked = address.get(PARAM.state);
    const requestedDialog = address.get(PARAM.dialog);
    if (requestedDialog === 'about' || window.location?.hash === '#about') {
      openAbout();
      return;
    }
    // the plain address, with nothing of the board asked, opens the setup
    var plain = ![PARAM.state, PARAM.screen, PARAM.game, PARAM_SEATS, PARAM.turn, PARAM.critter].some(function (k) { return address.has(k); });
    // &step=2|3 (the dialog's pages) belongs to the way in, whatever else the address names
    if (address.has(PARAM.step)) screen = 'setup';
    var gameAsked = address.get(PARAM.game);
    const gameId = isKnownGame(gameAsked) ? gameAsked : GAME_LAST_CARD;
    const playView = screen !== 'end' && screen !== 'setup' && !plain;
    if (await routeTable({screen,playView,gameId})) return;
    var setupDialog = (screen === 'setup' || plain) && (['2','3'].includes(address.get(PARAM.step)) || asked === 'small');
    if (playView || screen === 'end') { grow(); twinkle(); return; }
    if (setupDialog) await Promise.all([loadDecks(setupAreas()), styleTable(), loadAnswerIndex()]);
    var seatsAsked = address.get(PARAM_SEATS);
    if (['1', '2', '3', '4'].indexOf(seatsAsked) >= 0) { table.dataset.seats = seatsAsked; main.dataset.seats = seatsAsked; if (end) end.dataset.seats = seatsAsked; }
    var aloudAsked = address.get(PARAM.answers) === ANSWERS_ALOUD || address.get(PARAM.state) === 'shown';
    if (aloudAsked) table.dataset.answers = ANSWERS_ALOUD;
    if (aloudAsked && setEl) { var way = $('input[name="answers"][value="' + ANSWERS_ALOUD + '"]', setEl); if (way) way.checked = true; }
    wrapNames();
    showReviewNotice();
    if ((screen === 'setup' || plain) && setup) {
      main.dataset.screen = 'setup';
      if (setupDialog) setGame(NEEDS[gameAsked] ? gameAsked : GAME_LAST_CARD);
      var requestedSeat = $$('input[name="' + PARAM_SEATS + '"]', setEl).find(i => i.value === seatsAsked && !i.closest('label').hidden);
      if (requestedSeat) requestedSeat.checked = true;
      if (aloudAsked && way) way.checked = true;
      if (asked === 'small') $('input[name="' + PARAM_SEATS + '"][value="4"]', setEl).checked = true;
      setSeats(chosen(PARAM_SEATS));
      if (setupDialog) areasAsked((address.get(PARAM_AREAS) || '').split(','));
      var stepAsked = address.get(PARAM.step);
      var pageAsked = stepAsked === '3' ? 2 : stepAsked === '2' || asked === 'small' ? 1 : 0;
      if (pageAsked) openSet(pageAsked, gameCard(setEl.dataset.game));
      // &step=2&state=naming: the first player's name being typed, the sample's name in its field
      if (pageAsked === 1 && asked === 'naming') {
        var nm = $(NAME_IN, setEl);
        nm.value = DATA.typing; nm.setAttribute('data-sample', ''); named(nm);
        nm.focus({ preventScroll: true }); nm.setSelectionRange(nm.value.length, nm.value.length);
        // the focus held for the address (.is-focus, as the system's field has it): a window not in front draws no focus
        var held = nm.closest('.name-field'); held.classList.add('is-focus');
        nm.addEventListener('blur', function () { held.classList.remove('is-focus'); }, { once: true });
      }
      // the firs grow on arriving at "Choose a game", with no layer open over it
      if (!pageAsked) grow();
      twinkle();   // once when the page opens
    }
  }
  openAddress().catch(showPartError).finally(() => {
    d.documentElement?.removeAttribute('data-opening-table');
  });
