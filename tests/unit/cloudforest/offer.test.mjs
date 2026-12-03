// Offers follow the configured setup and selected deck.
import assert from 'node:assert/strict';
import {describe,it} from 'node:test';
import {catalogueOffer,selectedOffer} from '../../../src/apps/cloudforest/lib/offer.mjs';
import {independentCount} from '../../../src/apps/cloudforest/lib/evidence-supply.mjs';
import {effectiveRules} from '../../../src/apps/cloudforest/build/rules.mjs';
import {readForest} from '../../../src/apps/cloudforest/build/content.mjs';
import {card} from './fixtures.mjs';

const deck=readForest();
const {shared,games}=effectiveRules(deck.rules);
const measuredRule={id:'ladder',enabled:true,seats:[1],unit:'rungs',heights:[15]};
const allCards=count=>Array.from({length:count},(_,i)=>card(String(i)));
const offer=(seats,cards,extra={})=>selectedOffer({rule:measuredRule,cards,seats,answerSeconds:120,...extra});

describe('offer',()=>{
  it('uses the configured setup choices for every current game',()=>{
    for (const rule of Object.values(games)) for (const seats of rule.seats) {
      const result=selectedOffer({rule,cards:deck.cards,seats,answerSeconds:shared.timer.chosen});
      assert.equal(result.counts.length,rule.id==='ladder'?3:0,rule.id+' / '+seats);
      assert.deepEqual(result.reasons,[]);
    }
  });

  it('counts complete disjoint evidence when a shared line rules cards out together',()=>{
    const count=rows=>independentCount(rows.map((rests_on,i)=>card(String(i),{rests_on})));
    assert.equal(count([['p','q'],['p'],['q']]),2);
    assert.equal(count([['p','z'],['q','z']]),1);
    assert.equal(count([['a','b'],['b','c'],['a','c']]),1);
    assert.equal(count([['a','b'],['a','c'],['b','d']]),2);
  });

  it('CS.06 only a disabled game, unsupported seats or empty selection refuse setup',()=>{
    assert.deepEqual(offer(1,allCards(1)).reasons,[]);
    assert.deepEqual(offer(1,allCards(1),{areas:[]}).reasons,[{code:'empty-selection'}]);
    assert.deepEqual(offer(9,allCards(1)).reasons,[{code:'unsupported-seats'}]);
  });


  for (const id of ['last-card','collect','ladder','flash']) {
    it('restarts '+id+' at once only when all selected cards are answered',()=>{
      const cards=allCards(40);
      const answered=count=>({histories:{one:cards.slice(0,count).map(({id})=>id)}});
      const restartOf=extra=>selectedOffer({rule:games[id],cards,seats:2,...extra}).restart;
      assert.equal(restartOf(answered(39)),false);
      assert.equal(restartOf(answered(40)),true);
    });
  }

  it('catalogue access follows the game flag even with a short deck',()=>{
    for (const rule of Object.values(games)) {
      assert.equal(catalogueOffer(rule,[card('one')]).capable,rule.enabled);
      assert.equal(catalogueOffer({...rule,enabled:false},[]).capable,false);
    }
  });
});
