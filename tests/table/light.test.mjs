// node --test tests/table/light.test.mjs
// The lantern has a two-step flat pool at its foot. The active hand has one crisp spotlight.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {openTable,setHandCount,setSeatInTurn,tableWithSeats,SEAT_NUMBERS} from './table-page.mjs';
import {pressNext,startGame} from './live-table.mjs';

const WINDOWS = [{width:1440,height:900},{width:1440,height:780},{width:1024,height:768},{width:360,height:740}];
const FLATNESS_TOLERANCE = 0.02;
const NOTHING = 0;
const LIGHT_BOX = "document.querySelector('.turn-light').getBoundingClientRect().toJSON()";
// a tilted card's box leans off its middle by the sine of its tilt (at most 1.5 degrees, the laid tilt) times half a card's height
const TILT_LEAN = 6;
const ROUNDING = 1;
const GAMES = [
  {name:'Last card',query:'?state=choose',most:9},
  {name:'Ladder',query:'?game=ladder&state=choose',most:3},
  {name:'Collect',query:'?game=collect&state=ready',most:6},
];
// the table in each of its kinds of state: a live table, a question, the pause, and every game's own table
const EVERY_STATE = ['?state=choose','?state=played','?state=paused','?game=collect&state=ready','?game=ladder&state=choose','?game=flash&state=pick'];
const PRESSES_IN_A_ROUND = 40;
const SEATS_IN_A_ROUND = 4;
const TEXT_CONTRAST = 4.5;
const SYMBOL_CONTRAST = 3;
const HAND_LIGHT_SHARE = 1.5;
const LANTERN_POOL_SHARE = 116/190;
// run in the page: whose question's window is open, by the portraits it shows (none where no window is open)
const WINDOW_OWNERS = `(() => {
  const sheet = document.querySelector('#question-window');
  if (!sheet || sheet.hidden || !sheet.checkVisibility()) return [];
  return [...sheet.querySelectorAll('.question-portraits img')].map(img => img.getAttribute('src').split('/').pop());
})()`;
// run in the page: while the turn passes, where the pool stands (its middle and how much of it shows) in every frame
const WATCH_THE_POOL = duration => `new Promise(done => {
  const frames = [], start = performance.now(), pool = document.querySelector('.turn-light');
  const step = () => {
    const box = pool.getBoundingClientRect();
    frames.push({x:box.left+box.width/2,y:box.top+box.height/2,opacity:Number(getComputedStyle(pool).opacity)});
    if (performance.now()-start < ${duration}) requestAnimationFrame(step); else done(frames);
  };
  step();
})`;

// run in the page: the ratio an ellipse of light lies at (the token, as the drawn stump is stretched), and the height to width of each light shape
function measureLights() {
  const shapes = [['.turn-light',null],['.glow',null]].flatMap(([selector,pseudo]) => [...document.querySelectorAll(selector)].filter(element => element.checkVisibility()).map(element => {
    const style = getComputedStyle(element,pseudo);
    return {shape:selector+(pseudo ?? ''),width:parseFloat(style.width),height:parseFloat(style.height),
      elliptical:style.borderRadius==='50%'};
  }));
  return {shapes,centrePools:document.querySelectorAll('[class*="centre-light"]').length};
}
// run in the page: every element of the page and its two pseudo-elements that paints a gradient, a blur, a backdrop blur or a shadow with a blur radius
function findSoftLight() {
  const blurOf = shadow => [...shadow.matchAll(/(?:rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g)].map(match => Number(match[3]));
  const soft = [];
  let count = 0;
  for (const element of document.querySelectorAll('.turn-light, .glow, .stump, .stump *, .table-shade, .table-shade *, .lantern, .lantern *')) for (const pseudo of [null,'::before','::after']) {
    const style = getComputedStyle(element,pseudo);
    count++;
    const reasons = [];
    if (/gradient/.test(style.backgroundImage)) reasons.push('gradient');
    if (/blur/.test(style.filter)) reasons.push('blur filter');
    if (style.backdropFilter !== 'none' && style.backdropFilter !== undefined) reasons.push('backdrop filter');
    if (blurOf(style.boxShadow).some(blur => blur>0)) reasons.push('soft box shadow');
    if (blurOf(style.textShadow).some(blur => blur>0)) reasons.push('soft text shadow');
    if (/drop-shadow\([^)]*\)/.test(style.filter) && blurOf(style.filter.replace(/drop-shadow\(([^)]*)\)/g,'$1')).some(blur => blur>0)) reasons.push('soft drop shadow');
    if (reasons.length) soft.push((element.id || element.className?.baseVal || element.className || element.localName)+(pseudo ?? '')+': '+reasons.join(', '));
  }
  return {count,soft:[...new Set(soft)]};
}
// run in the page: the pool under the hand in turn and that hand's row of cards, as boxes. The hand's own box also holds the room
// for a lifted card above its cards (at the places where a card lifts) and for their shadow below, which no light follows; a card
// tilts about its middle, so the row's height is a card's layout height around the middle of the cards' tilted boxes.
function measurePool() {
  const box = element => element.getBoundingClientRect().toJSON();
  const hand = document.querySelector('.seat.is-turn .hand');
  const cards = [...hand.querySelectorAll('li:not(.gone,.drawn) .card')];
  const boxes = cards.map(box);
  const middle = (Math.min(...boxes.map(card => card.top))+Math.max(...boxes.map(card => card.bottom)))/2;
  const {left,width} = box(hand);
  return {pool:box(document.querySelector('.turn-light')),row:{left,width,top:middle-cards[0].offsetHeight/2,height:cards[0].offsetHeight}};
}

function readTurn() {
  const pool = document.querySelector('.turn-light').getBoundingClientRect();
  return [...document.querySelectorAll('.seat')].filter(seat => seat.checkVisibility()).map(seat => {
    const hand = seat.querySelector('.hand');
    const clip = hand.getBoundingClientRect();
    const cards = [...hand.querySelectorAll('li:not(.gone,.drawn) .card')].map(card => card.getBoundingClientRect()).map(card => clip ? {left:Math.max(card.left,clip.left),right:Math.min(card.right,clip.right)} : card);
    const middle = cards.length ? (Math.min(...cards.map(c => c.left))+Math.max(...cards.map(c => c.right)))/2 : null;
    return {seat:seat.dataset.p,outlined:seat.getAttribute('aria-current') === 'true',open:seat.classList.contains('is-turn'),
      animal:seat.querySelector('.portrait img')?.getAttribute('src').split('/').pop(),
      offset:middle === null ? null : Math.abs(middle-(pool.left+pool.width/2))};
  });
}

// run in the page: the ink of the pile's label and of the clock against the plate each stands on (the bark's own dark tone)
function measurePlates() {
  const luminance = ([r,g,b]) => {
    const channel = value => { const share = value/255; return share <= 0.03928 ? share/12.92 : ((share+0.055)/1.055)**2.4; };
    return 0.2126*channel(r)+0.7152*channel(g)+0.0722*channel(b);
  };
  const rgb = text => text.match(/[\d.]+/g).slice(0,3).map(Number);
  const sample = document.createElement('i');
  sample.style.color = 'var(--glass)';
  document.querySelector('#table').append(sample);
  const glass = getComputedStyle(sample).color;
  sample.remove();
  return ['.heap .time','.pile .follow-mark'].map(selector => {
    const style = getComputedStyle(document.querySelector(selector));
    const ink=selector.endsWith('.follow-mark')?getComputedStyle(document.querySelector(selector+' .suit-sign')).fill:style.color;
    const [light,dark] = [luminance(rgb(ink)),luminance(rgb(style.backgroundColor))].sort((a,b) => b-a);
    return {selector,isGlassPlate:style.backgroundColor === glass,ratio:(light+0.05)/(dark+0.05)};
  });
}

async function waitForSpotlight(page, {follow = false} = {}) {
  const settled=await page.js(`(async () => {
    const pool=document.querySelector('.turn-light');
    const deadline=performance.now()+5000;
    while (performance.now()<deadline) {
      const turn=(${readTurn})().find(row=>row.open);
      const held=document.querySelector('#question-window').open && document.querySelector('#table').dataset.engine==='last-card';
      const aligned = !${follow} || held || turn?.offset===null || turn?.offset<=${TILT_LEAN};
      if (aligned && !pool.hasAttribute('data-out') && !document.querySelector('.in-flight,.dealing-card')) return true;
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return false;
  })()`);
  assert.ok(settled,'the hand spotlight settled after the turn');
}

let page;
describe('The table\'s light',() => {
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const {width,height} of WINDOWS) {
    it('has only the hand and lantern pools at their own flat ellipse ratios at '+width+'x'+height,async()=>{
      await openTable(page,'?state=choose',width,height);
      const lights = await page.js(`(${measureLights})()`);
      assert.equal(lights.centrePools,NOTHING,'a pool at the middle of the table');
      assert.ok(lights.shapes.some(shape => shape.shape === '.turn-light'),'the pool under the hand');
      assert.ok(lights.shapes.some(shape => shape.shape === '.glow'),'the lantern\'s glow');
      for (const shape of lights.shapes) {
        const ratio = shape.height/shape.width;
        const {row} = await page.js(`(${measurePool})()`);
        // OX.17 the hand light follows the hand's aspect ratio.
        const expected = shape.shape === '.glow' ? LANTERN_POOL_SHARE : row.height/row.width;
        assert.ok(shape.elliptical,shape.shape);
        assert.ok(Math.abs(ratio-expected) <= expected*FLATNESS_TOLERANCE,shape.shape+' is '+ratio.toFixed(3)+' high to wide');
      }
    });
  }
  it('keeps the light, lantern and stump paint crisp in each kind of state',async()=>{
    for (const query of EVERY_STATE) {
      await openTable(page,query,1440);
      const {count,soft} = await page.js(`(${findSoftLight})()`);
      assert.ok(count > 0,query+': elements examined');
      assert.deepEqual(soft,[],query);
    }
  });
  it('has the pool under the hand as one flat step: no inner ring of light on the bark\'s own rings',async()=>{
    await openTable(page,'?state=choose',1440);
    const content = await page.js(`['::before','::after'].map(pseudo => getComputedStyle(document.querySelector('.turn-light'),pseudo).content)`);
    assert.deepEqual(content,['none','none']);
  });
  it('gives the lantern two flat ellipses, with a brighter inner step inside the outer step',async()=>{
    await openTable(page,'?state=choose',1440);
    const pool=await page.js(`(() => {
      const glow=document.querySelector('.glow');
      return [null,'::before'].map(pseudo=>{
        const style=getComputedStyle(glow,pseudo);
        return {width:parseFloat(style.width),height:parseFloat(style.height),
          colour:style.backgroundColor,radius:style.borderRadius,animation:style.animationName};
      });
    })()`);
    assert.deepEqual(pool.map(({width,height})=>[width,height]),[[190,116],[110,70]]);
    assert.ok(pool.every(step=>step.radius==='50%' && step.animation==='none'));
    const rgba = colour => {
      const matched = colour.match(/\((?:srgb )?([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)[,/ ]+([\d.]+)\)$/);
      assert.ok(matched,'a measured colour with opacity: '+colour);
      const scale = colour.startsWith('color(srgb ') ? 255 : 1;
      return {rgb:matched.slice(1,4).map(channel=>Math.round(Number(channel)*scale)),alpha:Number(matched[4])};
    };
    const [outer,inner] = pool.map(step=>rgba(step.colour));
    const hand = rgba(await page.js("getComputedStyle(document.querySelector('.turn-light')).backgroundColor"));
    assert.deepEqual([outer.alpha,inner.alpha,hand.alpha],[0.22,0.34,0.18]);
    assert.deepEqual(outer.rgb,hand.rgb,'the lantern and spotlight share the fireflies’ tone');
  });
  it('keeps the lantern pool and the hand spotlight still in an idle turn',async()=>{
    await openTable(page,'?state=choose',1440);
    const names = `['.glow','.turn-light'].map(selector => getComputedStyle(document.querySelector(selector)).animationName)`;
    assert.deepEqual(await page.js(names),['none','none']);
  });
  it('does not travel from seat to seat: the pool goes out where the turn has finished and comes on at the next',async()=>{
    await openTable(page,'?state=choose',1440);

    const first = await page.js(`(${readTurn})()`);
    const from = (await page.js(`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`));
    const watching = page.js(WATCH_THE_POOL(1500));
    const next=first.find(row=>!row.open);
    assert.ok(next);
    await setSeatInTurn(page,Number(next.seat));
    const frames = await watching;
    const to = await page.js(`(() => { const box = document.querySelector('.turn-light').getBoundingClientRect(); return {x:box.left+box.width/2,y:box.top+box.height/2}; })()`);
    assert.ok(Math.hypot(to.x-from.x,to.y-from.y) > 50,'the pool moved to the next seat: '+first.map(row => row.seat));
    const near = (frame,place) => Math.hypot(frame.x-place.x,frame.y-place.y) <= 2;
    assert.ok(frames.length > 10,'frames watched');
    for (const frame of frames) assert.ok(frame.opacity < 0.05 || near(frame,from) || near(frame,to),'the pool travelled: '+JSON.stringify(frame));
    assert.ok(frames.some(frame => frame.opacity < 0.05),'the pool went out between the seats');
  });
  it('keeps the timer text at 4.5:1 and the follow symbol at 3:1 or more on their plates',async()=>{
    await openTable(page,'?state=suit',1440);
    await page.js("document.querySelector('.suits [data-suit=leaf]').click()");
    await page.settle();
    const plates=await page.js(`(${measurePlates})()`);
    assert.equal(plates.length,2);
    assert.ok(plates[0].isGlassPlate,'the timer uses the lantern glass colour');
    assert.ok(plates[0].ratio>=TEXT_CONTRAST,JSON.stringify(plates[0]));
    assert.ok(plates[1].ratio>=SYMBOL_CONTRAST,JSON.stringify(plates[1]));
  });
  it('centres the lantern pool at the lantern foot and keeps it clear of the stock',async()=>{
    await openTable(page,'?state=choose',1440);
    const boxes=await page.js(`['.glow','.lamp','.heap .deck'].map(selector=>document.querySelector(selector).getBoundingClientRect().toJSON())`);
    const [pool,lantern,stock]=boxes;
    assert.ok(Math.abs(pool.left+pool.width/2-lantern.left-lantern.width/2)<=ROUNDING);
    assert.ok(pool.top<lantern.bottom && pool.bottom>lantern.bottom);
    assert.ok(pool.left>stock.right);
  });
  for (const seats of [2,3,4]) it('keeps the lantern pool fixed as the hand spotlight follows the turn among '+seats+' seats',async()=>{
    await openTable(page,tableWithSeats('?state=choose',seats),1440,900);
    const lantern=()=>page.js("document.querySelector('.glow').getBoundingClientRect().toJSON()");
    const before=await lantern();
    assert.ok(before.width && before.height);
    for (const seat of SEAT_NUMBERS[seats]) {
      await setSeatInTurn(page,seat);
      await waitForSpotlight(page,{follow:true});
      const glow = await lantern();
      assert.deepEqual(glow,before);
    }
  });

});

describe('The pool of light under the hand in turn',() => {
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const game of GAMES) for (const seatCount of [2,3,4]) for (const {width,height} of WINDOWS.slice(0,2)) {
    it('follows the active hand across hand sizes: '+game.name+' with '+seatCount+' seats at '+width+'x'+height+', each seat in turn with one card and with '+game.most,async()=>{
      await openTable(page,tableWithSeats(game.query,seatCount),width,height);
      for (const seat of SEAT_NUMBERS[seatCount]) for (const count of [1,game.most]) {
        await setSeatInTurn(page,seat);
        await setHandCount(page,{seat,count});
        await page.settle();
        await page.js("window.dispatchEvent(new Event('resize'))");
        await waitForSpotlight(page);
        const {pool,row} = await page.js(`(${measurePool})()`);
        const label = 'seat '+seat+' with '+count+' cards';
        // OX.17 the same proportional padding goes around the hand at every seat.
        assert.ok(Math.abs(pool.width-row.width*HAND_LIGHT_SHARE)<=ROUNDING,label+' across the row');
        assert.ok(Math.abs(pool.height-row.height*HAND_LIGHT_SHARE)<=ROUNDING,label+' down the row');
        assert.ok(Math.abs(row.left+row.width/2-pool.left-pool.width/2)<=ROUNDING,label+' centred across the row');
        assert.ok(Math.abs(row.top+row.height/2-pool.top-pool.height/2)<=TILT_LEAN,label+' centred down the row');
      }
    });
  }
  for (const {name,game} of [{name:'Last card',game:'last-card'},{name:'Ladder',game:'ladder'},{name:'Collect',game:'collect'}]) {
    it('follows the one seat that must act, through a round of '+name+': outline, open hand and pool agree after every press',async()=>{
      await startGame(page,{game,seats:SEATS_IN_A_ROUND,width:1440,height:900,seed:11});
      await waitForSpotlight(page,{follow:true});
      const seen = new Set();
      let previousLight, heldLight, heldQuestions = 0;
      for (let presses = 0;presses < PRESSES_IN_A_ROUND;presses++) {
        if (await page.js("document.querySelector('#main').dataset.screen === 'end'")) break;
        const rows = await page.js(`(${readTurn})()`);
        assert.equal(rows.filter(row => row.open).length,1,'one open hand: '+JSON.stringify(rows));
        const [open] = rows.filter(row => row.open);
        for (const row of rows.filter(each => each.outlined)) assert.equal(row.seat,open.seat,'the outline is on the seat with the open hand');
        // the signals stand on the seat whose question's window is open, never on another seat while that window is open
        const owners = await page.js(WINDOW_OWNERS);
        if (owners.length === 1) {
          assert.equal(open.animal,owners[0],'the open hand is not the seat whose window is open: '+JSON.stringify(rows));
          for (const row of rows.filter(each => each.outlined)) assert.equal(row.animal,owners[0],'the outline is on another seat while a window is open');
        }
        const light = await page.js(LIGHT_BOX);
        if (game==='last-card' && owners.length) {
          if (!heldLight) {
            assert.equal(previousLight?.seat,open.seat,'the throwing seat owned the pre-throw spotlight');
            heldLight = previousLight.box;
            heldQuestions++;
          }
          for (const side of ['x','y','width','height']) assert.ok(Math.abs(light[side]-heldLight[side])<=ROUNDING,
            'the held spotlight moved at '+side+' while seat '+open.seat+' answered');
        } else {
          heldLight = undefined;
          previousLight = {seat:open.seat,box:light};
          if (open.offset !== null) assert.ok(open.offset <= TILT_LEAN,'the pool is '+open.offset+' px from the middle of seat '+open.seat+'\'s cards');
        }
        seen.add(open.seat);
        if (!await pressNext(page,{settled:true})) break;
        if (!await page.js("document.querySelector('#main').dataset.screen==='end'")) await waitForSpotlight(page,{follow:true});
      }
      assert.ok(seen.size >= 2,'the turn passed through at least two seats: '+[...seen]);
      if (game==='last-card') assert.ok(heldQuestions>0,'a thrown card opened a held question');
    });
  }
});
