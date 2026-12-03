// Cloud Forest contract cases for table-time.
import { describe,it } from 'node:test';
import assert from 'node:assert/strict';
import { initialTime, settleTime, changeCover, restoreTime,CHECKPOINT_MS } from '../../../src/apps/cloudforest/lib/table-time.mjs';
import { collect } from '../../../src/apps/cloudforest/lib/game-collect.mjs';
import { lastCardGame } from '../../../src/apps/cloudforest/lib/game-last-card.mjs';
import { ladder } from '../../../src/apps/cloudforest/lib/game-ladder.mjs';
import { flash } from '../../../src/apps/cloudforest/lib/game-flash.mjs';
import { startBoardGame } from './board-game-position.mjs';
import { CONFIG } from '../../../src/apps/cloudforest/build/config.mjs';
const clock=()=>({...initialTime(1000),answerLeftMs:180000,question:{id:'q'},signalSeconds:[60,30,10],rules:{shared:{timer:CONFIG.timer}}});
describe('table time',()=>{
  it('charges flight to the table and starts the answer at exactly its appearance',()=>{
    const t=clock();
    assert.deepEqual(settleTime(t,1900,1900),[]);
    assert.equal(t.activeMs,900);
    assert.equal(t.answerLeftMs,180000);
    settleTime(t,1901,1900);
    assert.equal(t.answerLeftMs,179999);
  });

  it('advances only the table when the answer is absent or has already expired',()=>{
    for (const balance of [null,0]) {
      const t={...clock(),answerLeftMs:balance,question:null};
      assert.deepEqual(settleTime(t,1500),[]);
      assert.equal(t.answerLeftMs,balance);
      assert.equal(t.activeMs,500);
      assert.deepEqual(t.signalsSent,[]);
    }
  });

  it('refuses a non-finite answer start before changing either clock',()=>{
    const t=clock();
    assert.throws(()=>settleTime(t,1900,NaN),/answer start/);
    assert.equal(t.activeMs,0);
    assert.equal(t.answerLeftMs,180000);
  });
  it('12 crosses every signal, ten ticks and one horn in descending order once',()=>{
    const t=clock();
    const events=settleTime(t,181000);
    assert.deepEqual(events.filter(e=>e.type==='signal').map(e=>e.seconds),[60,30,10]);
    assert.deepEqual(events.filter(e=>e.type==='tick').map(e=>e.seconds),[10,9,8,7,6,5,4,3,2,1]);
    assert.equal(events.at(-1).type,'timeUp');
    assert.deepEqual(settleTime(t,181001),[]);
  });
  it('13 hide, an overlapping Leave sheet, wake and reload hold both clocks until explicit resume',()=>{
    const t=clock();
    settleTime(t,18000);
    changeCover(t,'hide',18000);
    changeCover(t,'leave',18001);
    changeCover(t,'visible',3618000);
    assert.equal(changeCover(t,'resume',3618000),false);
    changeCover(t,'close-leave',3618000);
    assert.deepEqual(settleTime(t,3618000),[]);
    assert.equal(t.answerLeftMs,163000);
    assert.equal(changeCover(t,'resume',3618000),true);
    settleTime(t,3619000);
    assert.equal(t.activeMs,18000);
    t.answerLeftMs=null;
    settleTime(t,3620000);
    assert.equal(t.activeMs,19000);
    assert.equal(t.answerLeftMs,null);
    restoreTime(t);
    assert.equal(t.runningSince,null);
    assert.ok(t.covers.includes('pause'));
  });
  it('12 and 38 deliver at the precise crossing and preserve delivered signals under a cover',()=>{
    assert.equal(CHECKPOINT_MS,5000);
    const t=clock();
    assert.deepEqual(settleTime(t,60999),[]);
    settleTime(t,61000);
    assert.deepEqual(settleTime(t,120999),[]);
    assert.deepEqual(settleTime(t,121000),[{type:'signal',seconds:60}]);
    assert.deepEqual(t.signalsSent,[60]);
    assert.deepEqual(settleTime(t,121000),[]);
    assert.equal(changeCover(t,'hide',121000),true);
    assert.equal(t.visible,false);
    assert.equal(changeCover(t,'resume',121001),false);
    assert.equal(changeCover(t,'visible',121002),true);
    assert.equal(t.visible,true);
    assert.equal(t.runningSince,null);
    assert.equal(changeCover(t,'resume',121003),true);
    assert.deepEqual(t.covers,[]);
    assert.deepEqual(settleTime(t,121004),[]);
    assert.equal(t.answerLeftMs,59999);
    assert.throws(()=>settleTime(t,121003),/instant/);
    assert.throws(()=>settleTime(t,NaN),/instant/);
    t.visible=false;t.covers=['away','leave','sleep'];
    restoreTime(t);
    assert.deepEqual(t.covers,['pause']);
    assert.equal(t.visible,true);
  });
  it('12 gives the one horn exactly at zero, after the final millisecond',()=>{
    const t=clock();
    assert.equal(t.checkpointMs,0);
    const before=settleTime(t,180999);
    assert.equal(t.answerLeftMs,1);
    assert.equal(before.filter(e=>e.type==='timeUp').length,0);
    assert.deepEqual(settleTime(t,181000),[{type:'timeUp',id:'q'}]);
    assert.deepEqual(settleTime(t,181001),[]);
    assert.equal(t.answerLeftMs,0);
    assert.equal(t.activeMs,180001);
    assert.equal(changeCover(t,'resume',181001),false);
    changeCover(t,'pause',181001);
    changeCover(t,'leave',181001);
    assert.equal(changeCover(t,'resume',181001),false);
  });
});

it('FR.11 F024 closes the Leave sheet and resumes if it was the only cover', () => {
  for (const cover of ['leave']) {
    const time = initialTime(10);
    changeCover(time, cover, 20);
    assert.equal(changeCover(time, 'close-' + cover, 30), true);
    assert.deepEqual(time.covers, []);
    assert.equal(time.runningSince, 30);

    changeCover(time, 'pause', 40);
    changeCover(time, cover, 50);
    changeCover(time, 'close-' + cover, 60);
    assert.deepEqual(time.covers, ['pause']);
    assert.equal(time.runningSince, null);
  }
});

for (const game of [collect, lastCardGame, ladder, flash]) {
  it('FN.15 '+game.id+' reopens behind Pause when saved with the Leave sheet open', async () => {
    const position = startBoardGame(game, {count: 10});
    position.act('leave');
    const {table} = await position.restore();

    assert.deepEqual(table?.covers, ['pause']);
    assert.ok(position.engine.legalActions(table).some(action => action.type === 'resume'));
  });
}
