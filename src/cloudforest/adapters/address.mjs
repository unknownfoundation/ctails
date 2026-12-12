// Load the addressed screen before applying its seats, state, focus and motion.
import { gameData } from '../game-tables.mjs';
import { address, PARAM, main, pageDocument, SEATS_PARAMETER, table, end, $, setup, $$ } from '../board-page.mjs';
import { COVER_PAUSED, ANSWERS_ALOUD } from '../engine/game-vocabulary.mjs';
import { showForestNotice, loadDecks, styleTable, showPartError } from './parts.mjs';
import { showGameStorageNotice, replaceLostGame, loadAnswerIndex, areasAsked, AREAS_PARAMETER, setupAreas } from '../managers/setup/areas.mjs';
import { openAbout } from '../managers/table/about-sheet.mjs';
import { grow, twinkle } from '../managers/scene/entrance.mjs';
import { later } from '../managers/scene/motion-lifecycle.mjs';
import { readMilliseconds } from '../managers/scene/token-reads.mjs';
import { focusQuiet } from '../managers/table/focus.mjs';
import { GAME_LAST_CARD } from '../engine/offer.mjs';
import { routeTable } from '../managers/setup/start-table.mjs';
import { setupDialogElement, setGame, gameOffers, setSeats, chosen, openSet, gameCard, named } from '../managers/setup/setup.mjs';
import { wrapNames } from '../managers/scene/seats.mjs';
import { NAME_INPUT } from '../managers/table/dom-hooks.mjs';

  export const ENDED_VISIT = 'forestEndedTable';
  function isKnownGame(game) { return gameData.games.includes(game); }
  function canonicalizeReviewAddress() {
    const invalidGame = address.has(PARAM.game) && !isKnownGame(address.get(PARAM.game));
    const legacyPause = address.get(PARAM.state) === 'abandon';
    if (!invalidGame && !legacyPause) return;
    if (invalidGame) address.delete(PARAM.game);
    if (legacyPause) address.set(PARAM.state, COVER_PAUSED);
    const query = address.toString();
    window.history.replaceState(window.history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
  }
  export function showTabsNotice() { showForestNotice('notice.tabs', showTabsNotice); }
  export function showReviewNotice() {
    const requested = address.get(PARAM.notice);
    if (requested === 'unavailable') showGameStorageNotice();
    if (requested === 'tabs') showTabsNotice();
  }
  export async function openAddress() {
    canonicalizeReviewAddress();
    let screen = address.get(PARAM.screen);
    const asked = address.get(PARAM.state);
    const requestedDialog = address.get(PARAM.dialog);
    if (requestedDialog === 'about' || window.location?.hash === '#about') {
      openAbout();
      return;
    }
    const storeRefusedEnd = window.history.state?.[ENDED_VISIT];
    if (typeof storeRefusedEnd === 'boolean') {
      window.history.replaceState(null,'');
      main.dataset.screen = 'setup';
      if (storeRefusedEnd) showGameStorageNotice();
      grow();
      later(twinkle, readMilliseconds('--logo-start'));
      pageDocument.documentElement?.removeAttribute('data-opening-table');
      focusQuiet(pageDocument.getElementById('setup-h'));
      return;
    }
    // the plain address, with nothing of the board asked, opens the setup
    const plain = ![PARAM.state, PARAM.screen, PARAM.game, SEATS_PARAMETER, PARAM.turn, PARAM.critter].some((k) => address.has(k));
    // &step=2|3 (the dialog's pages) belongs to the way in, whatever else the address names
    if (address.has(PARAM.step)) screen = 'setup';
    const gameAsked = address.get(PARAM.game);
    const gameId = isKnownGame(gameAsked) ? gameAsked : GAME_LAST_CARD;
    if (address.get(PARAM.notice) === '1') return replaceLostGame(gameId);
    const playView = screen !== 'end' && screen !== 'setup' && !plain;
    if (await routeTable({screen,playView,gameId})) return;
    const setupDialog = (screen === 'setup' || plain) && (['2','3'].includes(address.get(PARAM.step)) || asked === 'small');
    if (playView || screen === 'end') { grow(); later(twinkle, readMilliseconds('--logo-start')); return; }
    if (setupDialog) await Promise.all([loadDecks(setupAreas()), styleTable(), loadAnswerIndex()]);
    const seatsAsked = address.get(SEATS_PARAMETER);
    if (['1', '2', '3', '4'].indexOf(seatsAsked) >= 0) { table.dataset.seats = seatsAsked; main.dataset.seats = seatsAsked; if (end) end.dataset.seats = seatsAsked; }
    const aloudAsked = address.get(PARAM.answers) === ANSWERS_ALOUD || address.get(PARAM.state) === 'shown';
    if (aloudAsked) table.dataset.answers = ANSWERS_ALOUD;
    let way;
    if (aloudAsked && setupDialogElement) { way = $('input[name="answers"][value="' + ANSWERS_ALOUD + '"]', setupDialogElement); if (way) way.checked = true; }
    wrapNames();
    showReviewNotice();
    if ((screen === 'setup' || plain) && setup) {
      main.dataset.screen = 'setup';
      if (setupDialog) setGame(gameOffers[gameAsked] ? gameAsked : GAME_LAST_CARD);
      const requestedSeat = $$('input[name="' + SEATS_PARAMETER + '"]', setupDialogElement).find(i => i.value === seatsAsked && !i.closest('label').hidden);
      if (requestedSeat) requestedSeat.checked = true;
      if (aloudAsked && way) way.checked = true;
      if (asked === 'small') $('input[name="' + SEATS_PARAMETER + '"][value="4"]', setupDialogElement).checked = true;
      setSeats(chosen(SEATS_PARAMETER));
      if (setupDialog) areasAsked((address.get(AREAS_PARAMETER) || '').split(','));
      const stepAsked = address.get(PARAM.step);
      const pageAsked = stepAsked === '3' ? 2 : stepAsked === '2' || asked === 'small' ? 1 : 0;
      if (pageAsked) openSet(pageAsked, gameCard(setupDialogElement.dataset.game));
      // &step=2&state=naming: the first player's name being typed, the sample's name in its field
      if (pageAsked === 1 && asked === 'naming') {
        const nm = $(NAME_INPUT, setupDialogElement);
        nm.value = gameData.typing; nm.setAttribute('data-sample', ''); named(nm);
        nm.focus({ preventScroll: true }); nm.setSelectionRange(nm.value.length, nm.value.length);
        // the focus held for the address (.is-focus, as the system's field has it): a window not in front draws no focus
        const held = nm.closest('.name-field'); held.classList.add('is-focus');
        nm.addEventListener('blur', () => { held.classList.remove('is-focus'); }, { once: true });
      }
      // the firs grow on arriving at "Choose a game", with no layer open over it
      if (!pageAsked) grow();
      later(twinkle, readMilliseconds('--logo-start'));   // once when the page opens, as every site's logo
    }
  }

export function initializeAddress() {
  return openAddress().catch(error => showPartError(error, openAddress, openAddress)).finally(() => {
    pageDocument.documentElement?.removeAttribute('data-opening-table');
  });
}

