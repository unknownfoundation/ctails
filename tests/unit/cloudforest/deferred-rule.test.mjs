// The shipped factory must resolve all the names used during a real turn.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {describe,it} from 'node:test';
import {prepareRankedGame} from '../../../src/cloudforest/engine/questions/ranked-supply.mjs';
import {handZone,clockwiseSeat} from '../../../src/cloudforest/engine/hands.mjs';
import {GAME} from '../../../src/cloudforest/engine/offer.mjs';
import {startBoardGame,makeDeck} from './board-game-position.mjs';

describe('Deferred table rules',()=>{
  for(const id of ['last-card','ladder']) it(id+' opens, answers and ranks through the page factory',()=>{
    const app=new URL('../../../src/cloudforest/',import.meta.url);
    const window={};
    runInNewContext(readFileSync(new URL('../apps/cloudforest/dist/cloudforest/board-views.js',app),'utf8'),{window,URL});
    const rules=window.ForestBoards.scheduled({GAME,clockwiseSeat,handZone,prepareRankedGame});
    const rule=rules[id];
    assert.equal(rule?.id,id);
    const match=startBoardGame(rule,{seats:2,count:5,cards:makeDeck(12),areas:['one']});
    const action=match.actions('play')[0];
    match.act(action.type,{id:action.id});
    assert.equal(match.table.zones.pile.at(-1),action.id);
    match.act('show');match.act('mark',{outcome:'right'});match.act('next');
    assert.equal(match.table.results.at(-1).outcome,'right');
    assert.equal(rule.rank(match.table).flatMap(row=>row.seats).length,2);
  });
});
