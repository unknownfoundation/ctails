// A game's rules page, its head: the game's name alone; the family bar above already names the site and leads back to it.
// The page is drawn in the game's engine, so the game's cards on it look as its table draws them.
import { T } from '../../../build/locales.mjs';

export default game => `<main id="main" class="sheet" data-engine="${game}">
  <header class="sheet-head">
    <div class="title">
      <h1 data-label="game.${game}">${T('game.' + game)}</h1>
    </div>
  </header>

`;
