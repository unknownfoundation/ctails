// Compose each page and its deferred parts from the prepared Forest content.
import { E } from '../../../../../../scripts/build/escape.mjs';
import { T } from '../../../../../cloudforest/build/locales.mjs';
import { endReviews } from '../../../../../cloudforest/build/end-reviews.mjs';
import { readReviewCases } from '../../../../../cloudforest/build/content.mjs';
import { REVIEW_CASES_FILE } from '../../../../../../scripts/build/review-addresses.mjs';
import { CONFIG } from '../../../../../cloudforest/build/config.mjs';
import { drawing, readScriptDrawings } from '../../../../../cloudforest/build/drawings.mjs';
import { renderDocumentHead, renderTableDocumentHead, renderRulesDocumentHead } from '../../../../../cloudforest/views/document-head.mjs';
import { renderBodyOpening } from '../../../../../cloudforest/views/body-opening.mjs';
import figures from '../figures/figures.mjs';
import { renderNoticeHost } from '../../../../../shared/views/windows/notice.mjs';
import { renderTableShell, buildTablePart, buildQuestionPart } from '../../../../../cloudforest/views/table/table.mjs';
import { renderGameChoice } from '../../../../../cloudforest/views/setup/game-choice.mjs';
import { renderTableSetup } from '../../../../../cloudforest/views/setup/table-setup.mjs';
import end from '../../end/game-end/game-end.mjs';
import about from '../about/about.mjs';
import { resolveRulesFileName, renderRulesSheet } from '../../../../../cloudforest/views/rules/rules.mjs';
import { renderFoot } from '../../../../../cloudforest/views/foot.mjs';
import { renderScriptWords, selectTableWords } from '../../../../../cloudforest/build/script-words.mjs';
import gameData, { areaCards } from '../game-data/game-data.mjs';
import { packAnswerIndex } from '../../../../../cloudforest/build/answer-index.mjs';
import rulesTop from '../../../../../cloudforest/views/rules/rules-heading.mjs';
import { renderGameCards } from '../../../../../cloudforest/views/rules/game-cards.mjs';

import { forest, ruleBook } from '../../../../../cloudforest/build/page-data.mjs';

const CLOSE = '</body>\n</html>\n';
const DECK_BODY = 'page-deck';

// The card creatures first appear on the table. Keep their original SVG paths
// beside that part and leave the symbols used at Choose in the opening page.
const sprite = drawing('sprite');
const creatures = /<symbol id="gi-[^"]+"[\s\S]*?<\/symbol>/g;
// a rules page draws its cards and the rules' pictures exactly as the table and its rules window do, from the table's own sprite:
// the creatures, the suit and effect signs, the rules' marks, the verdicts, the games' marks and the Back arrow
const rulesSprite = sprite.replace(/<symbol id="(?!gi-|s-|mk-|effect-|rule-|v-|gm-|i-back")[^"]+"[\s\S]*?<\/symbol>\n?/g,'');
const index = (buildStamp) => [renderTableDocumentHead(), renderBodyOpening('', 'common.skip'), sprite.replace(creatures,'') + '\n', renderTableShell(), renderGameChoice(), renderTableSetup(), '</main>',
  about(), renderFoot({isAboutLink:false, buildStamp}), renderScriptWords(), gameData(), renderNoticeHost(T), CLOSE].join('');
function rulesReading(game) {
  const rule=ruleBook.games[game];
  const standard='<div class="r-body"'+(rule.listKits ? ' data-collect-default' : '')+'>'+renderRulesSheet(game)+'</div>';
  if (!rule.listKits) return standard;
  const variants=rule.listKits.filter(({services})=>services!==rule.defaultListEntries);
  return variants.map(({services})=>
    `<span class="collect-list-choice" id="services-${services}" aria-hidden="true"></span><div class="r-body">${renderRulesSheet(game,ruleBook,services)}</div>`
  ).join('')+standard;
}

// a game's rules page: its rules first, then the cards that game deals
const rulesPage = (game, buildStamp) => [renderRulesDocumentHead(game), renderBodyOpening(DECK_BODY, 'site.skipRules'), rulesSprite + '\n', rulesTop(game),
  '  <section class="rules rules-page" aria-labelledby="rules-text-h"><h2 id="rules-text-h" class="vh" data-label="tool.rules">' + T('tool.rules') + '</h2>' + rulesReading(game) + '</section>\n',
  renderGameCards(game), '</main>\n', renderFoot({isAboutLink:true, buildStamp}), CLOSE].join('');

function reviewCases(buildStamp) {
  const {title,cases,ends}=readReviewCases();
  const sections=[...new Set(cases.map(row=>row.group))].map(group=>
    '<section class="plank"><h2>'+E(group)+'</h2>'+cases.filter(row=>row.group===group).map(row=>
      // a case of another product opens in a new tab, as every link that leaves its product does
      '<article><h3><a href="'+E(row.state.startsWith('?')?'index.html'+row.state:row.state)+'"'+(row.state.startsWith('?')?'':' target="_blank" rel="noopener"')+'>'+E(row.id)+' · '+E(row.title)+'</a></h3>'+
      (row.words?'<blockquote>'+E(row.words)+'</blockquote><p>'+E(row.source)+'</p>':'')+'<p>'+E(row.verdict)+'</p></article>').join('')+'</section>');
  const rows=endReviews.filter(row=>row.outcome==='one' || row.outcome==='one-seat').map(({game,seats,end})=>
    '<tr><th scope="row">'+E(game)+'</th><td>'+seats+'</td><td>'+E(end)+'</td><td>'+
    endReviews.filter(row=>row.game===game && row.seats===seats && row.end===end).map(row=>
      '<a href="index.html'+E(row.state)+'">'+E(row.outcome)+'</a>').join(' · ')+'</td></tr>');
  return [renderDocumentHead({title:E(title),description:E(title)}),renderBodyOpening(DECK_BODY,'common.skip'),
    '<main id="main" class="sheet"><header class="sheet-head"><h1>'+E(title)+'</h1></header>',
    ...sections,'<section class="plank"><h2>'+E(ends.title)+'</h2><table><thead><tr>'+ends.columns.map(label=>'<th scope="col">'+E(label)+'</th>').join('')+'</tr></thead><tbody>',...rows,'</tbody></table></section></main>',renderFoot({isAboutLink:true, buildStamp}),CLOSE].join('');
}

const pages = ({reviewAddresses=false, buildStamp}={}) => ({
  ...(reviewAddresses && {[REVIEW_CASES_FILE]:reviewCases(buildStamp)}),
  'index.html': index(buildStamp),
  ...Object.fromEntries(CONFIG.games.map(game => [resolveRulesFileName(game), rulesPage(game, buildStamp)])),
});

export function parts() {
  const entries = { table: buildTablePart(), end: {markup: figures() + end(), drawings: readScriptDrawings()},
    'answer-index': packAnswerIndex() };
  entries.table.words = selectTableWords();
  entries.table.art = '<svg width="0" height="0" class="sprite" aria-hidden="true">'+sprite.match(creatures).join('')+'</svg>';
  entries['game-last-card'] = buildQuestionPart();
  for (const { id, cards } of forest.parts) entries['deck-' + id] = areaCards(cards);
  return entries;
}

export { pages };
