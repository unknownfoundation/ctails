// Setup hands the selected game and seats to the table that owns play.
import { reviewSetup, currentOffer } from './areas.mjs';
import { restorePlaying, openPlayReview, setupPosition, startPlaying } from '../table/table-opening.mjs';
import { chosen, setupDialogElement } from './setup.mjs';
import { SEATS_PARAMETER, pageDocument } from '../../board-page.mjs';
import { GAME_LAST_CARD, isOfferReady } from '../../engine/offer.mjs';
import { gameData } from '../../game-tables.mjs';
import { soundOn, audio } from '../table/sound-cues.mjs';
import { loadTable, showPartError, ForestPartError, showGameProblem } from '../../adapters/parts.mjs';
import { loadBoardViews } from '../table/deferred-board-views.mjs';
import { START } from '../table/dom-hooks.mjs';
import { pageNotices } from '../../../shared/interaction/page-notices.mjs';

  export async function routeTable({screen, playView, gameId}) {
    if (!reviewSetup && !playView) return restorePlaying();
    if (!playView && screen !== 'end') return false;
    return openPlayReview(gameId);
  }
  function readStart() {
    const seatsValue = chosen(SEATS_PARAMETER) || '2';
    const game = setupDialogElement.dataset.game || GAME_LAST_CARD;
    if (setupDialogElement.hidden || setupDialogElement.dataset.page !== '2' || !isOfferReady(gameData.offers[game], currentOffer)) return null;
    const draft = setupPosition(game, seatsValue);
    return { game, draft, scope: JSON.stringify(draft) };
  }
  let starting;
  export function startGame(selection = readStart()) {
    if (!selection || readStart()?.scope !== selection.scope) return Promise.resolve();
    starting ??= (async () => {
      if (soundOn) audio();
      await Promise.all([loadTable(selection.game), loadBoardViews()]);
      if (readStart()?.scope === selection.scope) await startPlaying(selection.game, selection.draft);
    })().finally(() => { starting = null; });
    return starting;
  }
  let startB;

export function initializeStartTable() {
  starting = null;
  startB = pageDocument.getElementById(START);
  startB?.addEventListener('click', () => {
    if (starting) return;
    const selection = readStart();
    startGame(selection).then(() => pageNotices.withdraw(startGame), error => {
      if (readStart()?.scope === selection?.scope) showPartError(error, startGame, () => startGame(selection));
      else if (!(error instanceof ForestPartError)) showGameProblem(error);
    });
  });
}

