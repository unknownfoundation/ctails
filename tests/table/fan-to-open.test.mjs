// node --test tests/table/fan-to-open.test.mjs
// The incoming cards keep their own tilt as their faces grow to acting size.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {openTable,setSeatInTurn} from './table-page.mjs';

const WIDTH = 1440;
const TWO_SEAT_LAST_CARD = '?state=choose&seats=2';
const MARK_THE_CARDS = "[...document.querySelectorAll('.seat .hand > li')].forEach((li,index)=>{li.dataset.mark = index;})";
const MARKS = "[...document.querySelectorAll('.seat .hand > li')].map(li=>li.dataset.mark ?? null)";

function handPose(seat) {
  return [...document.querySelectorAll('.seat[data-p="'+seat+'"] .hand > li:not(.drawn,.gone)')].map(slot=>({
    id:slot.dataset.card,turn:getComputedStyle(slot).rotate,width:slot.getBoundingClientRect().width
  }));
}

let page;
describe('The hands when the turn passes',()=>{
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  it('keeps each incoming card’s own tilt as its waiting face opens to acting size',async()=>{
    await openTable(page,TWO_SEAT_LAST_CARD,WIDTH);
    await page.settle();
    const waiting=await page.js("document.querySelector('.seat:not([hidden],.is-turn)').dataset.p");
    const poses=()=>page.js(`(${handPose})(${JSON.stringify(waiting)})`);
    const before=await poses();
    assert.ok(before.some(card=>Math.abs(parseFloat(card.turn))>0));
    await setSeatInTurn(page,waiting);
    await page.settle();
    const after=await poses();
    assert.deepEqual(after.map(({id,turn})=>[id,turn]),before.map(({id,turn})=>[id,turn]));
    assert.ok(after.every((card,i)=>card.width>before[i].width));
  });
  it('keeps the element of every card of every hand through a repaint of the table, so its move can be a transition',async()=>{
    await openTable(page,TWO_SEAT_LAST_CARD,WIDTH);
    await page.js(MARK_THE_CARDS);
    const before = await page.js(MARKS);
    assert.ok(before.length>1,'cards to follow');
    assert.ok(await page.press("document.querySelector('#pause')"),'the pause is pressed');
    assert.deepEqual(await page.js(MARKS),before);
  });
});
