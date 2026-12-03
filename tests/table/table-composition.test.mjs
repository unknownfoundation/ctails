// Run against the review build with the other table browser tests.
import {after,before,describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {openPage} from '../../scripts/look/page.mjs';
import {openTable,setHandCount,setSeatInTurn,tableWithSeats} from './table-page.mjs';
import {TABLE_LAYOUT} from '../../src/apps/cloudforest/build/config.mjs';
import {deckArrowBox} from '../../src/apps/cloudforest/features/table-layout.mjs';
import {startGame,pressNext} from './live-table.mjs';

describe('The playing table composition',()=>{
  let page;
  before(async()=>{page=await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  const read=fn=>page.js('('+fn.toString()+')()');
  for (const [width,height] of [[360,780],[1440,847]]) {
    for (const [game,state] of [['last-card','choose'],['ladder','choose'],['collect','ready'],['flash','pick']]) {
      it('shows the footer under the '+game+' table at '+width+', below its first screenful',async()=>{
        await openTable(page,'?state='+state+(game==='last-card'?'':'&game='+game),width,height);
        assert.equal(await page.js("document.querySelector('main').dataset.screen"),'play');
        assert.equal(await page.js("document.querySelector('footer.ft').checkVisibility()"),true);
        const {footTop,tableBottom}=await read(()=>({footTop:document.querySelector('footer.ft').getBoundingClientRect().top+scrollY,
          tableBottom:document.querySelector('.table').getBoundingClientRect().bottom+scrollY}));
        assert.ok(footTop>=tableBottom-1,'the footer lies over the table');
      });
    }
  }
  for(const [game,state] of [['collect','ready'],['collect','must-take'],['flash','pick']]){
    it('keeps the owl clear of the title and plates in '+game+' '+state+' on a phone',async()=>{
      await openTable(page,'?game='+game+'&state='+state,360,780);
      const collisions=await read(()=>{
        const speech=document.querySelector('.table-speech').getBoundingClientRect();
        return [...document.querySelectorAll('.table .title,.seat .plate')].filter(el=>el.checkVisibility()).filter(el=>{
          const box=el.getBoundingClientRect();
          return box.left<speech.right && box.right>speech.left && box.top<speech.bottom && box.bottom>speech.top;
        }).map(el=>el.className);
      });
      assert.deepEqual(collisions,[]);
    });
  }
  for (const [width,height] of [[360,780],[768,900],[1024,768],[1440,847]]) {
    for (const state of ['?state=must-take','?state=king-take','?game=collect&state=must-take','?game=ladder&state=must-take']) {
      it('clears the title, tools, owl, speech and every plate through the deck arrow’s travel at '+width+' '+state,async t=>{
        await openTable(page,state,width,height);
        const {deck,neighbours,extremes,topBack}=await read(()=>{
          const rect=element=>element.getBoundingClientRect().toJSON();
          const arrow=document.querySelector('.deck-arrow'),[bob]=arrow.getAnimations();
          bob.pause();
          const extremes=[0,bob.effect.getTiming().duration].map(time=>{
            bob.currentTime=time;
            return rect(arrow);
          });
          const neighbours=[...document.querySelectorAll('.table > .title,.table > .tools,.table .c-owl,.table-speech,.seat .plate')]
            .filter(el=>el.checkVisibility()).map(el=>[el.getAttribute('class'),rect(el)]);
          // the arrow stands over the top back, which lies one stack step up and to the left of the stack's box
          const step=-parseFloat(getComputedStyle(arrow).translate.split(' ').at(-1));
          return {deck:rect(document.querySelector('.deck .stack')),neighbours,extremes,topBack:step};
        });
        assert.ok(topBack>0,'the top back stands up and left of the stack');
        const swept=deckArrowBox(TABLE_LAYOUT,{...deck,x:deck.x-topBack,y:deck.y-topBack});
        assert.ok(Math.abs(extremes[0].bottom-swept.y-swept.height)<0.2);
        assert.ok(Math.abs(extremes[1].top-swept.y)<0.2,JSON.stringify({extremes,swept}));
        for (const box of extremes) {
          assert.ok(Math.abs(box.x-swept.x)<0.2 && Math.abs(box.width-swept.width)<0.2);
        }
        const gaps=neighbours.map(([name,box])=>[name,Math.hypot(
          Math.max(0,box.left-swept.x-swept.width,swept.x-box.right),
          Math.max(0,box.top-swept.y-swept.height,swept.y-box.bottom))]);
        for (const name of ['title','tools','c-owl','table-speech','plate']) {
          assert.ok(gaps.some(([classes])=>classes.split(' ').includes(name)),name);
        }
        for (const [name,gap] of gaps) assert.ok(gap>=TABLE_LAYOUT.air-0.1,name+' gap '+gap);
        t.diagnostic('Arrow gaps at '+width+'×'+height+' '+state+' '+gaps.map(([name,gap])=>name+' '+gap.toFixed(1)).join(', '));
      });
    }
  }
  it('fits the painted stump to the model box on each desktop',async()=>{
    for (const [width,height] of [[1440,847],[1288,607],[1024,768],[1100,700]]) {
      await openTable(page,'?state=choose',width,height+53);
      const measured=await read(()=>{
        const table=document.querySelector('#table').getBoundingClientRect();
        const stump=document.querySelector('.stump').getBoundingClientRect();
        const root=getComputedStyle(document.documentElement);
        return [table.width,table.height,stump.x-table.x,stump.y-table.y,stump.width,stump.height,
          root.getPropertyValue('--stump-w').trim(),root.getPropertyValue('--gutter').trim()];
      });
      assert.deepEqual(measured,[width,height,0,0,width,height,'100%','1.5rem']);
    }
  });
  it('keeps the suit keys and Leave action at their reference spacing across phone widths',async()=>{
    for (const [width,padding,gap,actionSize,wraps] of [
      [320,8,8,14,true],[359,8,8,14,true],[360,16,12,12,false],[391,16,12,12,false],[392,16,12,14,false],
    ]) {
      await openTable(page,'?state=suit',width);
      const suit=await read(()=>{
        const sheet=document.querySelector('.name-suit');
        return [sheet.checkVisibility(),parseFloat(getComputedStyle(sheet).paddingInlineStart),
          parseFloat(getComputedStyle(sheet.querySelector('.suits')).gap)];
      });
      assert.deepEqual(suit,[true,padding,gap],String(width));
      await openTable(page,'?state=abandon',width);
      const leave=await read(()=>{
        const controls=document.querySelector('.leave .family-sheet-actions');
        const first=controls.firstElementChild,last=controls.lastElementChild,style=getComputedStyle(last);
        return [last.checkVisibility(),parseFloat(style.fontSize),parseFloat(style.marginInlineStart)>0,
          last.offsetTop>first.offsetTop];
      });
      assert.deepEqual(leave,[true,actionSize,wraps,wraps],String(width));
    }
  });
  it('keeps the scaled tablet faces between the phone and desktop boundaries',async()=>{
    for (const [width,face] of [[767,104],[768,72.5],[900,85],[999,94.4]]) {
      await openTable(page,'?state=choose',width);
      const measured=await read(()=>{
        const seat=document.querySelector('.seat.is-turn');
        return {width:parseFloat(getComputedStyle(seat.querySelector('.hand .card')).width),
          seated:seat.hasAttribute('data-place'),gutter:getComputedStyle(document.documentElement).getPropertyValue('--gutter').trim()};
      });
      assert.ok(Math.abs(measured.width-face)<=0.1,width+' px viewport, '+measured.width+' px face');
      assert.equal(measured.seated,width>=768);
      assert.equal(measured.gutter,width>=768?'1.5rem':'1rem');
    }
  });
  it('uses the phone Flash grid up to 767 and the five-column tablet grid through 999',async()=>{
    for(const [width,columns,gap] of [[767,4,6],[768,5,8],[900,5,8],[999,5,8]]) {
      await openTable(page,'?game=flash&state=pick',width);
      const grid=await read(()=>{
        const board=document.querySelector('.flash-board'),first=board.firstElementChild;
        return [[...board.children].filter(card=>card.offsetTop===first.offsetTop).length,parseFloat(getComputedStyle(board).gap)];
      });
      assert.deepEqual(grid,[columns,gap],String(width));
    }
  });
  it('lays the hand in turn a tenth larger than a waiting hand where it fits, and at the common size where it scrolls',async()=>{
    const {turnCardShare}=TABLE_LAYOUT;
    for (const [width,height] of [[1288,660],[1440,900]]) {
      await openTable(page,tableWithSeats('?state=choose',4),width,height);
      for (const [count,share] of [[4,turnCardShare],[20,1]]) {
        await setHandCount(page,{seat:'turn',count});
        await page.settle();
        const [turn,waiting,scrolls]=await read(()=>{
          const face=selector=>parseFloat(getComputedStyle(document.querySelector(selector)).width);
          return [face('.seat.is-turn .hand li:not(.gone,.drawn) .card'),face('.seat:not(.is-turn) .hand li:not(.gone,.drawn) .card'),
            document.querySelector('.seat.is-turn .hand').hasAttribute('data-hand-scroll')];
        });
        assert.equal(scrolls,share===1,width+' px, '+count+' cards: the scroll');
        assert.ok(Math.abs(turn-waiting*share)<=0.5,width+' px, '+count+' cards: '+turn+' px against '+waiting+' px');
      }
    }
  });
  it('keeps the twenty Flash faces at 100 px with all four plates clear of the board',async()=>{
    await openTable(page,tableWithSeats('?game=flash&state=pick',4),1440,900);
    const {widths,gaps}=await read(()=>{
      const board=document.querySelector('.flash-board').getBoundingClientRect();
      const widths=[...document.querySelectorAll('.flash-board > li .card')].map(card=>parseFloat(getComputedStyle(card).width));
      const gaps=[...document.querySelectorAll('.seat .plate')].filter(plate=>plate.checkVisibility()).map(plate=>{
        const box=plate.getBoundingClientRect();
        return Math.hypot(Math.max(0,box.left-board.right,board.left-box.right),Math.max(0,box.top-board.bottom,board.top-box.bottom));
      });
      return {widths,gaps};
    });
    assert.deepEqual(widths,Array(20).fill(100));
    assert.equal(gaps.length,4);
    assert.ok(gaps.every(gap=>gap>=16-0.1),String(gaps));
  });
  it('switches the game catalogue from one column to two at the phone class boundary',async()=>{
    for (const [width,columns] of [[767,1],[768,2]]) {
      await openTable(page,'?screen=setup',width,900);
      const positions=await read(()=>[...document.querySelectorAll('.games .game')].map(game=>game.getBoundingClientRect().left));
      assert.equal(positions.length,4);
      assert.equal(new Set(positions).size,columns,'game columns at '+width);
    }
  });
  it('keeps every rank of a hand in turn exposed at the owners’ screen until the hand scrolls',async()=>{
    await openTable(page,tableWithSeats('?state=choose',4),1288,660);
    assert.deepEqual(await read(()=>{const box=document.querySelector('#table').getBoundingClientRect();return [box.width,box.height];}),[1288,607]);
    // the bottom seat, whose lane is the widest, is the hand in turn
    await setSeatInTurn(page,1);
    await setHandCount(page,{seat:3,count:6});
    let unscrolled=0;
    for (let count=6;count<=12;count++) {
      await setHandCount(page,{seat:'turn',count});
      await page.settle();
      const result=await read(()=>{
        const hand=document.querySelector('.seat.is-turn .hand');
        const ranks=[...hand.querySelectorAll('.corner .rk')].filter(e=>e.checkVisibility());
        return {scroll:hand.hasAttribute('data-hand-scroll'),ranks:ranks.filter(rank=>{
          const {x,y,width,height}=rank.getBoundingClientRect();
          return rank.closest('li').contains(document.elementFromPoint(x+width/2,y+height/2));
        }).length};
      });
      if (result.scroll) break;
      assert.equal(result.ranks,count,count+' cards');
      unscrolled=count;
    }
    assert.equal(unscrolled,12,'the hand scrolls from '+(unscrolled+1)+' cards');
  });
  it('keeps the owl at its common home on each occupied table',async()=>{
    for (const [width,inset] of [[1440,64],[1100,24]]) {
      for (const address of ['?state=choose','?game=collect&state=ready','?game=ladder&state=choose','?game=flash&state=pick']) {
        await openTable(page,address,width,900);
        const home=await read(()=>{
          const table=document.querySelector('#table').getBoundingClientRect();
          const owl=document.querySelector('#table .c-owl').getBoundingClientRect();
          return [table.right-owl.right,owl.top-table.top];
        });
        assert.ok(Math.abs(home[0]-inset)<=1 && Math.abs(home[1]-80)<=1,address+' '+home);
      }
    }
  });
  it('advances the rung on the acting plate of a four-seat fifteen-rung Ladder',async()=>{
    await startGame(page,{game:'ladder',seats:4,length:15,width:1440,height:900});
    const bars=()=>read(()=>[...document.querySelectorAll('.seat:not([hidden]) progress')].map(bar=>[bar.value,bar.max]));
    const opening=await bars();
    assert.deepEqual(opening,Array.from({length:4},()=>[0,15]));
    assert.equal(await read(()=>document.querySelector('.ladders')),null);
    for(let move=0;move<12 && (await bars()).every(([rung])=>rung===0);move++) assert.ok(await pressNext(page,{settled:true}));
    assert.ok((await bars()).some(([rung,target])=>rung>0 && target===15));
    assert.equal(await read(()=>document.querySelector('.pile').checkVisibility()),true);
  });
  it('shows a compact head after resizing mid-turn and holds the plates when the hand grows',async()=>{
    await openTable(page,'?state=choose',1440,900);
    await read(()=>{
      const sample=()=>{
        const plates=[...document.querySelectorAll('.seat:not([hidden]) .plate')].map(el=>{
          const {x,y,width,height}=el.getBoundingClientRect();
          return [x,y,width,height];
        });
        const frame=JSON.stringify([document.documentElement.dataset.screenClass,plates]);
        const frames=window.resizeFrames;
        if (frames.at(-1)!==frame) frames.push(frame);
        window.frameWatch=requestAnimationFrame(sample);
      };
      window.resizeFrames=[];
      sample();
    });
    await page.send('Emulation.setDeviceMetricsOverride',{width:1100,height:900,deviceScaleFactor:1,mobile:false});
    await page.settle();
    const frames=await read(()=>{
      cancelAnimationFrame(window.frameWatch);
      return window.resizeFrames.map(frame=>JSON.parse(frame)[0]);
    });
    assert.deepEqual(frames,['desktop','small-desktop']);
    assert.equal(await read(()=>document.documentElement.dataset.screenClass),'small-desktop');
    assert.equal(await read(()=>document.querySelector('.table .title .mh').checkVisibility()),false);
    const plates=()=>read(()=>[...document.querySelectorAll('.seat:not([hidden]) .plate')].map(el=>el.getBoundingClientRect().toJSON()));
    const before=await plates();
    await setHandCount(page,{seat:'turn',count:12});
    assert.deepEqual(await plates(),before);
  });
  it('centres the acting hand when it fits and puts waiting names and scores on one line at 360',async()=>{
    for (const game of ['last-card','collect','ladder']) {
      await startGame(page,{game,seats:3,width:360,height:740});
      await setHandCount(page,{seat:'turn',count:2});
      const state=await read(()=>{
        const hand=document.querySelector('.seat.is-turn .hand');
        const cards=[...hand.children].map(c=>c.getBoundingClientRect());
        const waiting=[...document.querySelectorAll('.seat:not([hidden],.is-turn) .plate')].map(plate=>{
          const name=plate.querySelector('.who').getBoundingClientRect(),score=plate.querySelector('.stand').getBoundingClientRect();
          return Math.max(name.top,score.top)<Math.min(name.bottom,score.bottom);
        });
        return {offset:(cards[0].left+cards.at(-1).right-innerWidth)/2,waiting};
      });
      assert.ok(Math.abs(state.offset)<=1,game+' offset '+state.offset);
      assert.deepEqual(state.waiting,[true,true]);
    }
  });
});
