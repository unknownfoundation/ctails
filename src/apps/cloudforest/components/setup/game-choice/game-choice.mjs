// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// "Choose a game": the page's own firs (the band of the forest on a phone, the row along the foot and the groves in
// the margins wider), the large masthead and a card for each game.
import { T, wordSpan } from '../../../build/locales.mjs';
import { drawing, use } from '../../../build/drawings.mjs';
import { CONFIG } from '../../../build/config.mjs';
import { forest, ruleBook } from '../../../build/page-data.mjs';
import { gameRuleSource } from '../../../lib/rule-fields.mjs';
import { catalogueOffer, seatRange } from '../../../lib/offer.mjs';
import { mastheadLarge } from '../../shared/masthead/masthead.mjs';
import { rulesFile } from '../../shared/rules/rules.mjs';

export function gameCatalogueRow(g,book,cards=forest.cards) {
  const rule = book.games[g];
  const offer = catalogueOffer(rule,cards);
  const off = !offer.enabled || !offer.capable;
  const seats = seatRange(rule.seats);
  const key = 'game.seats';
  const seatFill = JSON.stringify({min:gameRuleSource(g,'seatRange.minimum'),max:gameRuleSource(g,'seatRange.maximum')});
  const description = 'gamedescription.' + g;
  const how = wordSpan(description);
  const title = `<h3 id="gh-${g}" data-closed-set="cloudforest/rules#games[].game" data-closed-value="${rule.dataGame}" data-label="game.${g}">${T('game.' + g)}</h3>`;
  const open = `<button class="g-open" type="button" data-game="${g}" aria-labelledby="gh-${g}" aria-describedby="gw-${g}" aria-haspopup="dialog"${off ? ' disabled' : ''}></button>`;
  const reason = off ? `<p class="g-reason" data-reason="owner-disabled">${wordSpan('offer.ownerDisabled')}</p>` : '';
  return `<li class="game${off ? ' is-off' : ''}" data-game="${g}">${use('gm-' + g, 'g-mark', 'focusable')}<div class="g-words">${title}<p class="g-how" id="gw-${g}">${how}</p><p class="g-seats" data-label="${key}" data-label-fill='${seatFill}'>${T(key,{min:seats.minimum,max:seats.maximum})}</p>${reason}</div>${open}<p class="g-acts"><a class="g-rules" href="${rulesFile(g)}" id="gr-${g}" aria-labelledby="gr-${g} gh-${g}" data-label="tool.rules">${T('tool.rules')}</a></p></li>`;
}


export default (book = ruleBook) => `<section class="screen setup" id="setup" data-game="${CONFIG.firstGame}" aria-labelledby="setup-h">
  <div class="fband" aria-hidden="true">
    ${drawing('forest-band')}
  </div>
  ${drawing('forest-row')}
  ${drawing('forest-side-left')}
  ${drawing('forest-side-right')}
  <header class="screen-head">
    ${mastheadLarge()}
  </header>
  <div class="screen-in">
  <h2 class="choose-h" id="setup-h" tabindex="-1" data-label="setup.stepGame">${T('setup.stepGame')}</h2>
  <noscript><p>${T('site.scripts')}</p></noscript>
  <form class="s-form" id="s-form" action="index.html">
    <ul class="games">
${CONFIG.games.map(id => gameCatalogueRow(id,book)).join('\n')}
      </ul>
  </form>
  </div>
</section>

`;
