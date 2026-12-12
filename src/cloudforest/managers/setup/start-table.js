  // Setup hands the selected game and seats to the table that owns play.
  async function routeTable({screen, playView, gameId}) {
    if (!reviewSetup && !playView) return restorePlaying();
    if (!playView && screen !== 'end') return false;
    return openPlayReview(gameId);
  }
  function readStart() {
    const seatsValue = chosen(PARAM_SEATS) || '2';
    const game = setEl.dataset.game || GAME_LAST_CARD;
    if (setEl.hidden || setEl.dataset.page !== '2' || !isOfferReady(DATA.offers[game], currentOffer)) return null;
    const draft = setupPosition(game, seatsValue);
    return { game, draft, scope: JSON.stringify(draft) };
  }
  let starting = null;
  function startGame(selection = readStart()) {
    if (!selection || readStart()?.scope !== selection.scope) return Promise.resolve();
    starting ??= (async () => {
      if (soundOn) audio();
      await Promise.all([loadTable(selection.game), loadBoardViews()]);
      if (readStart()?.scope === selection.scope) await startPlaying(selection.game, selection.draft);
    })().finally(() => { starting = null; });
    return starting;
  }
  const startB = d.getElementById(START);
  startB?.addEventListener('click', () => {
    if (starting) return;
    const selection = readStart();
    startGame(selection).then(() => pageNotices.withdraw(startGame), error => {
      if (readStart()?.scope === selection?.scope) showPartError(error, startGame, () => startGame(selection));
      else if (!(error instanceof ForestPartError)) showGameProblem(error);
    });
  });
