// node --test tests/table/hand-gap.test.mjs
// Measure each card's exposed strip in the overlapping phone hand and each wide hand's step and covered captions.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {openTable} from './table-page.mjs';

const COLLECT_WITH_LARGEST_HANDS = '?game=collect&state=ready';
const STACKED_WIDTHS = [360,650];
const WIDE_WIDTHS = [1000,1440];
const ROUNDING = 1;
const VISIBLE_STRIP = 40;
const CARDS_TO_MEASURE_AT_LEAST = 2;

// run in the page: for each visible hand, the gaps between its cards measured from each card's box to the neighbour's painted edge (its box
// grown by every shadow that is not inset), and the steps from each card's left edge to the next. The small tilt of a card laid by hand is a look
// added to the place and would make the boxes of tilted cards unequal, so it is switched off while the cards are measured.
function measureHands() {
  const shadowsOf = style => (style.boxShadow.match(/(?:rgba?\([^)]*\)|[^,])+/g) ?? []).filter(text => text.trim() !== 'none').map(text => {
    const [x,y,blur,spread] = (text.match(/-?\d+(?:\.\d+)?px/g) ?? []).map(parseFloat);
    return {x,y,blur:blur ?? 0,spread:spread ?? 0,inset:/\binset\b/.test(text)};
  });
  const painted = card => {
    const box = card.getBoundingClientRect();
    const reach = {left:box.left,right:box.right,top:box.top,bottom:box.bottom};
    for (const shadow of shadowsOf(getComputedStyle(card)).filter(row => !row.inset)) {
      const grow = shadow.spread+shadow.blur;
      reach.left = Math.min(reach.left,box.left+shadow.x-grow);
      reach.right = Math.max(reach.right,box.right+shadow.x+grow);
      reach.top = Math.min(reach.top,box.top+shadow.y-grow);
      reach.bottom = Math.max(reach.bottom,box.bottom+shadow.y+grow);
    }
    return {box,reach};
  };
  return [...document.querySelectorAll('.seat')].filter(seat => seat.checkVisibility()).flatMap(seat => {
    const hand = seat.querySelector('.hand');
    if (!hand.checkVisibility()) return [];
    const tilted = [...hand.children].map(li => [li,li.style.rotate,li.style.transition]);
    tilted.forEach(([li]) => { li.style.rotate = 'none'; li.style.transition = 'none'; });
    const cards = [...hand.querySelectorAll('li .card')].map(card=>({...painted(card),shift:parseFloat(getComputedStyle(card.closest('li')).getPropertyValue('--hand-shift')) || 0})).sort((a,b) => a.box.left-b.box.left);
    const horizontal = [], steps = [];
    let rows = 0;
    cards.forEach((card,index) => {
      const next = cards[index+1];
      if (next && Math.abs(next.box.top-card.box.top) < 2) { horizontal.push(next.box.left-card.reach.right); steps.push(next.box.left-next.shift-card.box.left+card.shift); }
      if (cards.some(other => other.box.top > card.box.bottom-2 && other.box.left < card.box.right && other.box.right > card.box.left)) rows++;
    });
    const width = cards[0]?.box.width ?? 0;
    const captionEdge = Math.max(...[...hand.querySelectorAll('li:not(:last-child) .card')].map(card =>
      card.querySelector('.caption').getBoundingClientRect().right - card.getBoundingClientRect().left));
    tilted.forEach(([li,rotate,transition]) => { li.style.rotate = rotate; li.style.transition = transition; });
    return [{turn:seat.classList.contains('is-turn'),count:cards.length,horizontal,steps,rowsBelow:rows,width,captionEdge,
      scrolls:hand.hasAttribute('data-hand-scroll')}];
  });
}

let page;
describe('The steps in a hand',() => {
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const width of STACKED_WIDTHS) {
    it('show a 40 px strip on one overlapped row in every hand at '+width,async()=>{
      await openTable(page,COLLECT_WITH_LARGEST_HANDS,width);
      await page.press("document.querySelector('.seat:not(.is-turn) .hand-toggle')");
      const hands = await page.js(`(${measureHands})()`);
      assert.ok(hands.some(hand => hand.turn),'a hand in turn');
      assert.ok(hands.some(hand => !hand.turn),'a waiting hand is open');
      for (const hand of hands) assert.equal(hand.rowsBelow,0,'a hand wraps to a second row');
      const strips = hands.flatMap(hand => hand.steps);
      assert.ok(strips.length > CARDS_TO_MEASURE_AT_LEAST,'cards to measure');
      for (const strip of strips) assert.ok(Math.abs(strip-VISIBLE_STRIP) <= ROUNDING,'unequal strips: '+JSON.stringify(hands));
      for (const hand of hands) assert.ok(hand.captionEdge <= VISIBLE_STRIP + ROUNDING,'a card covers a caption');
    });
  }
  for (const width of WIDE_WIDTHS) {
    it('are even in every hand on the wide table and keep each caption clear, at '+width,async()=>{
      await openTable(page,COLLECT_WITH_LARGEST_HANDS,width);
      const hands = await page.js(`(${measureHands})()`);
      const [turn] = hands.filter(hand => hand.turn);
      assert.ok(turn.count > CARDS_TO_MEASURE_AT_LEAST,'the hand in turn has cards to measure');
      for (const hand of hands) {
        assert.equal(hand.rowsBelow,0,'a hand lies in more than one row');
        assert.ok(hand.steps.length > 0,'steps to measure');
        for (const step of hand.steps) assert.ok(Math.abs(step-hand.steps[0]) <= ROUNDING,'an uneven step: '+JSON.stringify(hand.steps));
        const [step] = hand.steps;
        assert.ok(step >= hand.captionEdge-ROUNDING,'a card covers a caption');
        if (hand.scrolls) assert.ok(step >= hand.width,'a spaced row overlaps');
      }
    });
  }
});
