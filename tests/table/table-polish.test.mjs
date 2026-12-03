// The measurements use the same review positions a player can open from the catalogue.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {startGame} from './live-table.mjs';
import {openPage} from '../../scripts/look/page.mjs';
import {forestIndex,forestOrigin,openTable,tableWithSeats} from './table-page.mjs';

const games=['?state=choose','?game=collect&state=ready','?game=ladder&state=choose','?game=flash&state=pick'];
const speechStates=['?state=must-take','?state=played','?state=round-finishing','?state=last-deck','?game=ladder&state=must-take','?game=ladder&state=up'];
const heights={360:780,1440:847};
let page;
const read=(fn,...args)=>page.js('('+fn+')(...'+JSON.stringify(args)+')');
const open=(query,width)=>openTable(page,query,width,heights[width]);

function plateMeasurements(){
  return [...document.querySelectorAll('.seat:not([hidden]) .plate')].map(plate=>{
    const box=plate.getBoundingClientRect();
    const rect=node=>node.getBoundingClientRect();
    const slots=[...plate.querySelectorAll('.who,.score,.answer-counts,.plate-bar,.hand-toggle,.hand-count')]
      .filter(node=>node.checkVisibility() && rect(node).width>0);
    const faults=[];
    for(const [index,slot] of slots.entries()){
      const a=rect(slot);
      if(a.left<box.left-1 || a.right>box.right+1 || innerWidth===360 && a.bottom>box.bottom+1) faults.push(slot.className+' outside');
      for(const other of slots.slice(index+1)){
        const b=rect(other);
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
          faults.push(slot.className+' covers '+other.className);
      }
    }
    const broken=[...plate.querySelectorAll('.who .w')].filter(word=>{
      const range=document.createRange();range.selectNodeContents(word);
      return new Set([...range.getClientRects()].map(r=>r.top)).size>1;
    }).map(word=>word.textContent);
    return {faults,broken,box:[box.x,box.y,box.width,box.height].map(Math.round),
      lines:Math.round(rect(plate.querySelector('.pts')).height/parseFloat(getComputedStyle(plate.querySelector('.answer-counts')).lineHeight))};
  });
}
function speech(){
  const line=document.querySelector('.owl-line');
  const gaps=[...line.querySelectorAll('img')].flatMap(img=>{
    const sibling=img.nextElementSibling;
    if(!sibling || !/^[,.]/.test(sibling.textContent)) return [];
    const range=document.createRange();range.setStart(sibling.firstChild,0);range.setEnd(sibling.firstChild,1);
    return [range.getBoundingClientRect().left-img.getBoundingClientRect().right];
  });
  const rows=new Map();
  const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode;
    for(const word of node.data.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)){
      const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
      const top=Math.round(range.getBoundingClientRect().top);
      rows.set(top,(rows.get(top)??0)+1);
    }
  }
  return {count:line.querySelectorAll('img').length,gaps,text:line.innerText,rows:[...rows.values()]};
}
function corners(rank){
  return [...document.querySelectorAll('.hand')].filter(hand=>hand.checkVisibility()).flatMap(hand=>{
    const cards=[...hand.querySelectorAll('li:not(.gone,.drawn) .card')];
    return cards.slice(0,-1).flatMap((card,index)=>{
      const next=cards[index+1].getBoundingClientRect();
      if(next.left>=card.getBoundingClientRect().right) return [];
      const value=card.querySelector('.effect-figure') ?? card.querySelector('.rk');
      if(!value || !card.querySelector('.corner .sign') || getComputedStyle(value).clipPath!=='none') return [];
      value.textContent=rank;
      return [value,card.querySelector('.corner .sign')].map(mark=>{
        const r=mark.getBoundingClientRect();return Math.round(r.right-next.left);
      });
    });
  });
}
function shuffle(){
  const deck=document.querySelector('.deck .stack').getBoundingClientRect();
  const pile=document.querySelector('.pile-stack').getBoundingClientRect();
  const layers=[...document.querySelectorAll('.shuffle-card')].map(e=>e.getBoundingClientRect());
  const plates=[...document.querySelectorAll('.seat:not([hidden]) .plate')].map(e=>e.getBoundingClientRect());
  return {row:document.querySelector('.decks-count').checkVisibility({visibilityProperty:true}),
    centres:layers.map(r=>Math.round(r.x+r.width/2)),deck:deck.x+deck.width/2,pile:pile.x+pile.width/2,
    clear:layers.every(r=>plates.every(p=>r.right<=p.left || r.left>=p.right || r.bottom<=p.top || r.top>=p.bottom))};
}
describe('Forest review table',()=>{
  before(async()=>{page=await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for(const width of [360,1440]){
    for(const game of ['ladder','flash']) it('fits a single '+game+' plate at '+width,async()=>{
      await startGame(page,{game,seats:1,width,height:heights[width],seed:11});
      const plates=await read(plateMeasurements);
      assert.equal(plates.length,1);
      assert.deepEqual(plates[0].faults,[]);
    });
    for(const game of games) for(const seats of [2,3,4]){
      it('keeps names whole and plate slots separate at '+[width,game,seats].join(' '),async()=>{
        await open(tableWithSeats(game,seats),width);
        const plates=await read(plateMeasurements);
        assert.equal(plates.length,seats);
        assert.deepEqual(plates.flatMap(p=>[...p.broken,...p.faults]),[]);
        if(width===1440 && game.includes('ladder')) assert.equal(new Set(plates.map(p=>p.lines)).size,1);
      });
    }
    for(const seats of [2,3,4]) it('shares each plate size and each clear place with Flash at '+width+' seats '+seats,async()=>{
      await open(tableWithSeats(games[0],seats),width);
      const reference=await read(plateMeasurements);
      await open(tableWithSeats(games[3],seats),width);
      const flash=await read(plateMeasurements);
      assert.equal(flash.length,seats);
      for(const [index,plate] of flash.entries()){
        const [x,y,w,h]=reference[index].box;
        assert.deepEqual(plate.box.slice(2),[w,h]);
        if(width===1440){
          const fits=await read(([x,y,w,h])=>{
            const b=document.querySelector('.flash-board').getBoundingClientRect();
            return Math.hypot(Math.max(b.left-x-w,x-b.right,0),Math.max(b.top-y-h,y-b.bottom,0))>=16;
          },[x,y,w,h]);
          if(fits) assert.deepEqual(plate.box,[x,y,w,h]);
        }
      }
    });
    for(const query of speechStates) it('speaks once with punctuation against the portrait at '+width+' '+query,async()=>{
      await open(query,width);
      const line=await read(speech);
      assert.ok(line.text);
      assert.ok(line.count<=1,JSON.stringify(line));
      assert.ok(line.rows.length<=1 || line.rows.every(count=>count>1),JSON.stringify(line));
      assert.ok(line.gaps.every(gap=>Math.abs(gap)<1),JSON.stringify(line));
    });
    it('says the next Ladder act without repeating the rung at '+width,async()=>{
      await open(games[2],width);
      assert.doesNotMatch((await read(speech)).text,/\||Rung \d/i);
    });
    it('uses the setup mode on the question action at '+width,async()=>{
      for(const [query,label] of [['?state=played','Choose'],['?state=played&answers=aloud','Say']]){
        await open(query,width);
        assert.equal(await page.js("document.querySelector('.question-actions button').innerText.trim()"),label);
      }
    });
    it('keeps question kinds off the Flash board at '+width,async()=>{
      await open(games[3],width);
      const text=await page.js("document.querySelector('.flash-board').innerText");
      assert.ok(text);
      assert.doesNotMatch(text,/How it works|What it is|Which to pick|When to use/i);
    });
    for(const query of ['?state=king-take',games[1],games[2]]) it('exposes the widest rank and suit at '+width+' '+query,async()=>{
      await open(query,width);
      for(const rank of ['10','+2','-1']){
        const edges=await read(corners,rank);
        assert.ok(edges.length);
        assert.ok(edges.every(overlap=>overlap<=0),rank+' protrudes by '+Math.max(...edges));
      }
    });
    it('fits each area caption on one line at '+width,async()=>{
      for(const query of [games[0],games[2],games[3]]){
        await open(query,width);
        const lines=await read(()=>[...document.querySelectorAll('.caption-text')].filter(e=>e.checkVisibility()).map(e=>e.offsetHeight/parseFloat(getComputedStyle(e).lineHeight)));
        assert.ok(lines.length && Math.max(...lines)<1.1,query+' '+lines);
      }
    });
    it('shows the suit heading and its four keys in the footer at '+width,async()=>{
      await open('?state=suit',width);
      assert.equal(await page.js("document.querySelector('#ns-h').getBoundingClientRect().height>2"),true);
      assert.equal(await page.js("document.querySelectorAll('.name-suit .family-sheet-actions [data-suit]').length"),4);
    });
    it('keeps the head above the open question and verdict at '+width,async()=>{
      for(const query of ['?state=played','?game=ladder&state=up']){
        await open(query,width);
        assert.ok(await page.js("document.querySelector('.question-window').getBoundingClientRect().top>=document.querySelector('.title .decks-left').getBoundingClientRect().bottom"));
      }
    });
    it('keeps the deck row above the flight and shows the gather in progress at '+width,async()=>{
      const frames=[];
      for(const query of ['?state=shuffle','?state=shuffle&at=500']){
        await open(query,width);frames.push(await read(shuffle));
      }
      assert.ok(frames.every(frame=>frame.row && frame.clear && frame.centres.length),JSON.stringify(frames));
      assert.notDeepEqual(frames[0].centres,frames[1].centres);
      const mid=frames[1];assert.ok(mid.centres.every(x=>x>Math.min(mid.deck,mid.pile)+1 && x<Math.max(mid.deck,mid.pile)-1),JSON.stringify(mid));
    });
    it('centres shared winners under one place and holds column sizes across outcomes at '+width,async()=>{
      const stages=[];
      for(const outcome of ['one','shared-second','shared-first-2','all-tied']){
        await open('?screen=end&game=ladder&seats=4&end=early&outcome='+outcome,width);
        const stage=await read(()=>{
          const seats=[...document.querySelectorAll('.end-seat')];
          const bounds=seats.map(s=>s.getBoundingClientRect());
          const labels=[...document.querySelectorAll('.end-place-badge')].filter(e=>e.checkVisibility());
          const winners=seats.filter(s=>s.dataset.place==='1').map(s=>s.querySelector('.end-figure').getBoundingClientRect());
          return {widths:bounds.map(b=>Math.round(b.width)),places:labels.map(e=>e.innerText),ys:labels.map(e=>Math.round(e.getBoundingClientRect().y)),
            centre:(Math.min(...winners.map(b=>b.left))+Math.max(...winners.map(b=>b.right)))/2};
        });
        stages.push(stage);
        if(width===360){
          assert.match(stage.places.join(' '),/1st/);
          if(outcome==='shared-second') assert.ok(stage.places.includes('Shared 2nd'));
          assert.ok(Math.abs(stage.centre-width/2)<2,JSON.stringify(stage));
        }else{
          assert.equal(new Set(stage.ys).size,1);
          if(outcome==='shared-second') assert.ok(stage.places.includes('Shared 2nd'));
          assert.deepEqual(stage.widths,stages[0].widths);
        }
      }
    });
    it('keeps whole names and balanced lines in the winners’ heading at '+width,async()=>{
      for(const outcome of ['all-tied','shared-first-2']){
        await open('?screen=end&game=ladder&seats=4&end=early&outcome='+outcome,width);
        const lines=await read(()=>{
          const title=document.querySelector('.end-winner'),walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT),lines={};
          while(walker.nextNode()){
            const node=walker.currentNode;
            for(const word of node.data.matchAll(/\S+/g)){
              const r=document.createRange();r.setStart(node,word.index);r.setEnd(node,word.index+word[0].length);
              (lines[Math.round(r.getBoundingClientRect().top)]??=[]).push(word[0]);
            }
          }
          return Object.values(lines);
        });
        assert.ok(lines.length && lines.every(words=>words.length>=2),JSON.stringify(lines));
        if(outcome==='shared-first-2') for(const name of ['Bit Flip','Byte Sized']) assert.ok(lines.some(words=>words.join(' ').includes(name)));
      }
    });
    it('gives a solo player a headline and a separate score row at '+width,async()=>{
      await open('?screen=end&game=ladder&seats=1&end=early&outcome=one-seat',width);
      assert.ok(await page.js("document.querySelector('.end-winner').innerText.trim()"));
      assert.doesNotMatch(await page.js("document.querySelector('.end-owl').innerText"),/place|leader|leads/);
      assert.ok(await page.js("document.querySelector('.end-seat-score').getBoundingClientRect().bottom<=document.querySelector('.end-seat-totals').getBoundingClientRect().top+1"));
    });
    it('opens the two storage notices separately at '+width,async()=>{
      await open('?notice=1',width);
      assert.ok(await page.js("document.querySelector('#lost-game').open"));
      assert.ok(await read(()=>{
        const dialog=document.querySelector('#lost-game'),style=getComputedStyle(dialog),text=document.createRange();
        text.selectNodeContents(dialog.querySelector('p'));
        return dialog.offsetWidth<=Math.ceil(text.getBoundingClientRect().width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight))+1;
      }));
      await open('?notice=unavailable',width);
      assert.ok(await page.js("document.querySelector('#notice').checkVisibility()"));
      assert.ok(await page.press("document.querySelector('#notice button')"));
      assert.equal(await page.js("document.querySelector('#notice').checkVisibility()"),false);
    });
    it('retries the failed rules from its warning at '+width,async()=>{
      await open('',width);
      await page.send('Network.enable');
      await page.send('Network.setBlockedURLs',{urls:['*rules-last-card.js']});
      try{
        assert.ok(await page.press("document.querySelector('.g-rules[data-rules=last-card]')"));
        await read(()=>new Promise(resolve=>{
          const warning=document.querySelector('#part-error');
          if(!warning.hidden) return resolve();
          new MutationObserver(()=>resolve()).observe(warning,{attributes:true});
        }));
      }finally{await page.send('Network.setBlockedURLs',{urls:[]});}
      assert.ok(await page.press("document.querySelector('#part-error button')"));
      assert.ok(await read(async()=>{
        for(let i=0;i<50;i++){
          if(document.querySelector('#rules').open && document.querySelector('#part-error').hidden) return true;
          await new Promise(done=>setTimeout(done,30));
        }
        return false;
      }));
    });
    it('dismisses the quiet Balloon line at '+width,async()=>{
      const refusal=await page.send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError')}})"});
      try{
        await page.load(new URL('../cloudballoon/index.html',forestIndex).href,{width,height:heights[width],wait:300,origin:forestOrigin});
      }finally{await page.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:refusal.identifier});}
      assert.equal(await page.js("document.querySelector('.storage-unavailable').checkVisibility()"),true);
      const style=await page.js("(()=>{const s=getComputedStyle(document.querySelector('.storage-unavailable'));return [s.padding,s.backgroundColor]})()");
      assert.deepEqual(style,['0px','rgba(0, 0, 0, 0)']);
      assert.ok(await page.press("document.querySelector('.storage-unavailable button')"));
      assert.equal(await page.js("document.querySelector('.storage-unavailable').checkVisibility()"),false);
    });
    it('names the start action once in the setup prompt at '+width,async()=>{
      await open('?step=3',width);
      const label=await page.js("document.querySelector('#set').innerText");
      assert.equal((label.match(/Set the table/gi)??[]).length,1);
      assert.doesNotMatch(label,/then Start\./);
    });
  }
});
