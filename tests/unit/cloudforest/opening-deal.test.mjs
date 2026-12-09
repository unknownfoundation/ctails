// Each game supplies its opening flight with the places that were actually dealt.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import {tableSceneFor} from './scene-fixture.mjs';
import {dealFlights} from './deal-flights.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {runInNewContext} from 'node:vm';
import {flashGame as flash} from '../../../src/cloudforest/engine/games/game-flash.mjs';
import {ladderGame as ladder} from '../../../src/cloudforest/engine/games/game-ladder.mjs';
import {collectGame as collect} from '../../../src/cloudforest/engine/games/game-collect.mjs';
import {lastCardGame} from '../../../src/cloudforest/engine/games/game-last-card.mjs';
import {buildReviewPosition as reviewPosition} from '../../../src/cloudforest/build/review-position.mjs';
import {forest,ruleBook} from '../../../src/cloudforest/build/page-data.mjs';
import { createSeededRandom as seeded } from '../../../src/shared/adapters/random.mjs';
import {renderScriptWords as scriptWords, selectTableWords as tableWords} from '../../../src/cloudforest/build/script-words.mjs';
import {createTableEngine as tableEngine} from '../../../src/cloudforest/engine/table.mjs';

const features=new URL('../../../src/cloudforest/',import.meta.url);
const read=name=>readFileSync(resolveSourceUrl(new URL(name,features)),'utf8');
const GAME={flash:'flash',ladder:'ladder',collect:'collect'};
const GAME_LAST_CARD='last-card';
const areas=forest.parts.map(part=>part.id);

describe('The opening deal',()=>{
  for (const game of [lastCardGame,ladder,collect,flash]) {
    it('AF.06 '+game.id+' sends all opening places to the flight once',()=>{
      const rule=ruleBook.games[game.id], shared=ruleBook.shared;
      const engine=tableEngine({game,rule,cards:forest.cards,shared,seeded,areaOrder:areas,fingerprint:forest.fingerprint});
      const seats=[{id:'1',slots:[0],animals:['fox']},{id:'3',slots:[1],animals:['owl']}];
      const {table,events}=engine.start({game:game.id,seats,areas,way:rule.ways[0],height:rule.heights?.[0],answerSeconds:shared.timer.chosen},
        {seed:17,tableId:'opening',now:0});
      assert.ok(table,game.id);
      const laid=tableSceneFor(table,[],events).moves.map(move=>move.card);
      const expected=game===flash ? table.zones.laid : seats.flatMap(({id})=>table.zones['hand:'+id]);
      assert.ok(expected.length>0);
      assert.deepEqual([...laid].sort(),[...expected].sort());
      assert.equal(new Set(laid).size,expected.length);
    });
  }

  for (const game of [lastCardGame,ladder,collect,flash]) {
    it(game.id+' announces right, wrong, missed aloud and late verdicts',()=>{
      const markup=scriptWords();
      const templates={...JSON.parse(markup.slice(markup.indexOf('>')+1,markup.lastIndexOf('</script>'))),...tableWords()};
      const spoken={textContent:''};
      const listener = {addEventListener() {},getElementById:()=>({textContent:JSON.stringify(templates)})};
      const notify=runInNewContext(read('adapters/script-words.js')+'\n'+['managers/table/table-opening.js','managers/table/table-session-actions.js','managers/table/table-painting.js','managers/table/table-leaving.js'].map(read).join('\n')+'\nsay=spoken; playTableEvent',{
        GAME,GAME_LAST_CARD,lastCardGame,collect,d:listener,window:listener,narrow:listener,
        STATE_WRONG:'wrong',ANSWERS_ALOUD:'aloud',spoken,DATA_LABEL:'[data-label]',$$:()=>[],
      });
      const verdicts = { pick:{right:'Right',wrong:'Wrong',late:'Time is up: no answer'},
        aloud:{right:'Right',wrong:'Missed',late:'Time is up: no answer'} };
      for (const mode of ruleBook.games[game.id].ways) {
        for (const [outcome,expected] of Object.entries(verdicts[mode])) {
          const position=reviewPosition(game,new URLSearchParams({seats:'2',answers:mode}),{seed:17});
          if (game===flash) position.move('choose');
          else {
            if (!position.actions('play').length) position.move('draw');
            position.move('play');
          }
          const event=position.answer(outcome).find(event=>event.type==='verdict');
          assert.deepEqual(event.seatOutcomes.map(row=>row.outcome),[outcome]);
          notify(event,position.table);
          assert.equal(spoken.textContent,expected);
        }
      }
    });
  }

  it('AF.06 a started event alone does not sound a deal without a flight',()=>{
    const cues=[];
    const noop=()=>{};
    const listener={addEventListener:noop};
    const notify=runInNewContext(['managers/table/table-opening.js','managers/table/table-session-actions.js','managers/table/table-painting.js','managers/table/table-leaving.js'].map(read).join('\n')+'\nplayTableEvent',{
      GAME,GAME_LAST_CARD,lastCardGame,collect,d:listener,window:listener,narrow:listener,
      SOUND_KNOCK:'knock',soundOn:true,play:cue=>cues.push(cue)
    });
    notify({type:'started'},{game:'ladder',rules:{game:{handSize:0}}});
    assert.deepEqual(cues,[]);
  });
});

it('S1.09 every landing face stays transparent through its own delay and flight, including a clipped face',async()=>{
  const masks=[],flights=[];
  const hands=[{id:'whole'},{id:'clipped',box:{left:-10,right:90}}];
  const seam=dealFlights({hands,onFlight:(record,delay)=>flights.push([record.id,delay]),
    onFace:(record,frames,timing)=>masks.push([record.id,Array.from(frames,frame=>frame.opacity),timing])});
  const deal=runInNewContext(read('managers/scene/table-motion.mjs')+'\nmoveToSlots',{...seam,window:{matchMedia:()=>({matches:false})},
    getComputedStyle:()=>({getPropertyValue:()=>100}),soundOn:false,ms:token=>token==='--dur-deal'?200:100});
  await deal(hands.map(card=>card.id),'deal');
  assert.deepEqual(masks.map(([id])=>id),['whole','clipped']);
  for (const [id,opacity,timing] of masks) {
    assert.deepEqual(opacity,[0,0]);
    assert.deepEqual([id,timing.delay],flights.find(([card])=>card===id));
    assert.equal(timing.fill,'backwards');
    assert.equal(timing.duration,100);
  }
});
