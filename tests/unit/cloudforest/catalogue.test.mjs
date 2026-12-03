// The site's catalogue computes its rule and its displayed quantities.
import assert from 'node:assert/strict';
import {it} from 'node:test';
import {catalogueOffer,selectedOffer} from '../../../src/apps/cloudforest/lib/offer.mjs';
import {ruleBook} from '../../../src/apps/cloudforest/build/page-data.mjs';
import {card} from './fixtures.mjs';

it('A small Ladder deck leaves its catalogue control open',async()=>{
  const {gameCatalogueRow}=await import('../../../src/apps/cloudforest/components/setup/game-choice/game-choice.mjs');
  const rule=ruleBook.games.ladder;
  const cards=Array.from({length:12},(_,index)=>card('ladder-'+index));
  assert.deepEqual(selectedOffer({rule,cards,seats:4}).reasons,[]);
  assert.deepEqual(catalogueOffer(rule,cards).reasons,[]);
  const html=gameCatalogueRow('ladder',ruleBook,cards);
  assert.match(html,/data-game="ladder"/);
  assert.doesNotMatch(html,/disabled|g-reason|too few/i);
});
