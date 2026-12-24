// A game's rules page, its head: the game's name and the green Back. Back returns where the reader came from: the
// playing table (whose saved game the browser's history holds) or "Choose a game"; opened from anywhere else it goes to
// "Choose a game". The page is drawn in the game's engine, so the game's cards on it look as its table draws them.
import { T } from "../../../pages/locales.mjs";
import { use } from "../../../pages/drawings.mjs";

export default (game) => `<main id="main" class="sheet" data-engine="${game}">
  <header class="sheet-head">
    <div class="title">
      <h1 data-label="game.${game}">${T("game." + game)}</h1>
    </div>
    <a class="action-button tool wood rules-back" href="index.html"><span>${use("i-back")}<span class="tool-word" data-label="common.back">${T("common.back")}</span></span></a>
  </header>
`;
