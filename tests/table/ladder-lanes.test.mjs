// The occupied seats keep the target they selected throughout a Ladder game.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {startGame} from './live-table.mjs';

describe('The rung under a Ladder plate',()=>{
  let page;
  before(async()=>{page=await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const width of [360,1024,1440]) for (const target of [5,10,15]) {
    it('shows all four starting rungs at '+width+' and the target of '+target,async()=>{
      await startGame(page,{game:'ladder',width,height:900,length:target,seats:4});
      const bars=await page.js(`[...document.querySelectorAll('.seat:not([hidden])')].map(seat=>{
        const bar=seat.querySelector('progress'),portrait=seat.querySelector('.portrait').getBoundingClientRect();
        const plate=seat.querySelector('.plate').getBoundingClientRect(),r=bar.getBoundingClientRect();
        return {value:bar.value,max:bar.max,shown:bar.checkVisibility() && r.width>0 && r.height>0,
          aligned:r.left>=plate.left && r.right<=plate.right,portrait:portrait.width>=24};
      })`);
      assert.deepEqual(bars,Array(4).fill({value:0,max:target,shown:true,aligned:true,portrait:true}));
      assert.equal(await page.js("document.documentElement.scrollWidth>innerWidth"),false);
    });
  }
});
