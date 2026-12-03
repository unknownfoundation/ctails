  // Setup hands the selected game and seats to the table that owns play.
  function startTable(g, seatsValue) {
    return startPlaying(g, seatsValue);
  }
  async function routeTable({screen, playView, gameId}) {
    if (!reviewSetup && !playView) return restorePlaying();
    if (!playView && screen !== 'end') return false;
    return openPlayReview(gameId);
  }
  async function startGame(start) {
    var v = chosen(PARAM_SEATS) || '2', g = setEl.dataset.game || GAME_LAST_CARD;
    areasLine();
    if (!isOfferReady(DATA.offers[g],currentOffer)) return;
    if (soundOn) audio();
    await loadTable(g);
    if (setEl.hidden || setEl.dataset.game !== g || chosen(PARAM_SEATS) !== v || !isOfferReady(DATA.offers[g],currentOffer)) return;
    if (start) {
      await start(g, v);
      clearPartError();
    }
  }
  var starting = null;
  var startB = d.getElementById(START);
  if (startB) startB.addEventListener('click', function () { if (!starting) starting = startGame(startTable).catch(error=>showPartError(error,startB,()=>startB.click())).finally(() => { starting = null; }); });

