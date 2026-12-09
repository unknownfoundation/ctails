// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
import { resolveSourceUrl } from '../../lib/roots.mjs';
import {findSeatSignals as seatSignals} from '../../../src/cloudforest/managers/table/table-scene.mjs';
import {tableSceneFor} from './scene-fixture.mjs';
// Presentation contracts at the boundary between the engine position, templates and table styles.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {runInNewContext} from 'node:vm';
import {areaCards} from '../../../src/apps/cloudforest/components/shared/game-data/game-data.mjs';
import {forest,buildPrintedCard as printedCard} from '../../../src/cloudforest/build/page-data.mjs';
import * as cardTemplate from '../../../src/cloudforest/views/table/card.mjs';

import {focusAfterTableAction} from '../../../src/cloudforest/managers/table/table-focus.mjs';
import {boardView} from '../../../src/cloudforest/views/table/board-view.mjs';
import {lastCardBoard} from '../../../src/cloudforest/views/table/last-card-board.mjs';
import {siteWord} from '../../../src/cloudforest/build/locales.mjs';
import {suitWord,} from '../../../src/cloudforest/engine/deck/deck-vocabulary.mjs';
import {questionCardEffect} from '../../../src/cloudforest/engine/games/last-card-effect.mjs';
import {lastCardGame} from '../../../src/cloudforest/engine/games/game-last-card.mjs';
import {game,lastCardTable} from './sheet-table.mjs';

import {reachedState} from '../../addresses/registered.mjs';

const app = new URL('../../../src/apps/cloudforest/',import.meta.url);
const read = path => readFileSync(resolveSourceUrl(new URL(path,app)),'utf8');
const styles = path => read('components/'+path+'.css');

describe('The playing table at the page boundary',() => {
  it('F108 names the one draw that found a fitting Last card play',()=>{
    const table=lastCardTable();
    const cone=['number','cone'], leaf=['number','leaf'];
    table.arrange({hands:[[cone,leaf],[leaf]],stock:[cone],reserve:[leaf]});
    table.press('play');
    table.judge('right');
    table.press('next');
    // One press draws one card; this one fits, so the turn stays with the seat that drew it.
    table.press('draw');
    const prompt={textContent:''};
    const questionPrompt={textContent:''};
    const paint=runInNewContext(read('features/owl-prompt.js')+'\npaintTableOwl',{
      DATA:{shared:{owlVariants:{'choose.last-card':['{name}, choose a card. {detail}']}}},
      boardNames:()=>({'seat-0':'Hazel','seat-1':'Alder'}),findActor:()=>({dataset:{p:'seat-1'}}),
      playingCards:new Map(),tableScene:{...tableSceneFor(table.table),owl:{key:'choose.last-card',index:0,fields:{seat:'seat-1'}}},LAST_CARD_JOKER:'joker',questionCardEffect,suitWord,GAME:{flash:'flash',ladder:'ladder',collect:'collect'},
      word:(key,values,count)=>siteWord(key,count).replace(/\{(\w+)\}/g,(_,name)=>values[name]),
      table:{},questionWindow:{},$:selector=>selector==='.owl-prompt' ? prompt : questionPrompt,
    });
    const position=table.table;
    const owl={state:{key:'choose.last-card',index:0,fields:{seat:'seat-1'}}};
    paint({...position,owl},table.actions('play'),'focus');
    assert.match(prompt.textContent,/You drew 1 card to find a play\./);
    assert.equal(questionPrompt.textContent,'');
  });
  it('seats every Last card player at the playable bottom slot on their phone turn',() => {
    const ring = ['bottom','left','top','right'];
    const els = ring.map((at,i) => ({dataset:{p:String(i+1),at}}));
    const position = runInNewContext(read('features/seats.js')+'\n(t,phone)=>positionHands(t,phone)',{
      seats:els,RING:ring,GAME_LAST_CARD:'last-card'
    });
    for (const ids of [['1','3'],['1','2','3'],['1','2','3','4']]) {
      for (const turnSeat of ids) {
        const table = {game:'last-card',rules:{game:{handSize:2}},turnSeat,seats:ids.map(id=>({id}))};
        position(table,true);
        assert.equal(els.find(el=>el.dataset.p===turnSeat).dataset.at,'bottom');
        assert.equal(new Set(els.map(el=>el.dataset.at)).size,4);
        position(table,false);
        assert.deepEqual(els.map(el=>el.dataset.at),ring);
      }
    }
  });

  it('all four games install one engine session and one set of lifecycle listeners',() => {
    const files = JSON.parse(read('build.json')).scripts.parts.filter(p=>p.startsWith('src/apps/cloudforest/features/') && p.endsWith('.js'));
    const binding = files.map(p=>read(p.replace('src/apps/cloudforest/',''))).join('\n');
    for (const expression of [/=\s*playSession\(/g,/navigator\.wakeLock\.request\(/g,/addEventListener\('freeze'/g]) {
      assert.equal([...binding.matchAll(expression)].length,1,String(expression));
    }
  });


  it('a rejected wake lock reports the error once and allows a later attempt',async () => {
    const warnings = [], requests = [];
    const refusal = new Error('Wake lock unavailable');
    const binding = ['features/managers/table/table-opening.js','features/managers/table/table-session-actions.js','features/managers/table/table-painting.js','features/managers/table/table-leaving.js'].map(read).join('\n');
    const cover = read('features/pause.js') + binding.slice(binding.indexOf('  function updatePlayWake'),binding.indexOf('  function playTableEvent'));
    const paint = runInNewContext(cover+'\npaintPlayCover',{
      observeKeyboardInput(){},
      PAUSE_END:'[data-paused-tool=end]', $:()=>({}), onKey() {}, playing:{table:{covers:[]},actions:()=>[]}, table:{dataset:{}}, pausedIs:()=>{}, holdTable:()=>{}, rulesEl:{open:false},GAME:{ladder:'ladder'},
      reviewing:false, reviewSetup:false, lostTable:false, d:{hidden:false},window:{history:{state:null},addEventListener(){}},
      COVER_PAUSED:'paused', backCover:null, RULES_DEPARTURE:'forestRulesTable',
      heldWake:null, requestingWake:false, DATA:{shared:{keepScreenAwake:true}},
      navigator:{wakeLock:{request:kind=>{ requests.push(kind); return Promise.reject(refusal); }}},
      showGameProblem:error=>warnings.push(error)
    });
    const position={game:'last-card',covers:[]};
    await Promise.all([paint(position),paint(position)]);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(warnings,[refusal]);
    assert.deepEqual(requests,['screen']);
    await paint(position);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(requests,['screen','screen']);
  });

  it('FR.11 F045 the returning tab explains its pause until the player resumes',async () => {
    const table = {dataset:{},setAttribute() {}};
    const context = {dataset:{},textContent:'',hidden:true};
    const source = read('features/pause.js');
    const paint = runInNewContext(source+'\nbindPauseCover(); paintPlayCover',{onKey() {}, observeKeyboardInput(){}, table,playing:{actions:()=>[]},pausedIs:()=>{},coverGame:(_,cover)=>{table.dataset.cover=cover;},
      PLAY_COVER:'#cover',PAUSE_END:'[data-paused-tool=end]', lostTable:false, window:{setTimeout(){},history:{state:null},addEventListener(){}}, owlPeekDelay:()=>20000, ms:()=>0,
      COVER_PAUSED:'paused',COVER_SLEPT:'slept',RULES_DEPARTURE:'forestRulesTable',rulesEl:{open:false},GAME:{ladder:'ladder'},holdTable:()=>{},d:{getElementById:()=>({addEventListener(){}})},$:selector=>selector==='.pause-reason' ? context : ({setAttribute(){},addEventListener(){},textContent:"",hidden:true,append(){},classList:{remove(){}}}),focusQuiet() {},updatePlayWake:()=>{},word:key=>key,backCover:null});
    await paint({game:'last-card',covers:['pause']},'visible');
    assert.equal(table.dataset.cover,'back');
    assert.equal(context.hidden,false);
    assert.equal(context.textContent,'cover.back');
  });

  it('an empty pile clears the last card and its spoken name',()=>{
    const removed=[],pile={removeAttribute:key=>removed.push(key)},top={replaceChildren(){},dataset:{card:'old'}};
    const paint=runInNewContext((read('features/managers/table/table-control-routing.js')+read('features/play-question.js'))+'\npaintPile',{
      tableScene:{pile:[]},table:{},d:new EventTarget(),TOP_CARD:'.top-card',PILE:'.pile',
      SUITS_BUTTON:'.suits button',$$:()=>[],$:selector=>selector==='.pile'?pile:top,
    });
    paint({});
    assert.equal(top.dataset.card,undefined);
    assert.deepEqual(removed,['role','aria-label']);
  });

  it('only the acting seat has aria-current and a cover clears it',() => {
    const heard=[];
    const seats=['1','3'].map(id=>({id,dataset:{p:id},attributes:new Map(),setAttribute(key,value){this.attributes.set(key,value);},
      removeAttribute(key){this.attributes.delete(key);}}));
    const table={dataset:{},toggleAttribute(key,value){this[key]=value;}};
    const acts=runInNewContext(read('features/acting-seat.js')+'\n(t,actions)=>paintActingSeat(t,playSeat(seatSignals(t,actions).inTurn),seatSignals(t,actions).gold)',{
      table,seats,seatSignals,GAME:{all:'all',flash:'flash'},playSeat:id=>seats.find(seat=>seat.id===id),
      previousView:{turnSeat:'1'},tell:line=>heard.push(line),nameOf:seat=>'Fox '+seat.id,
      word:(_,slots)=>slots.name+"'s turn."
    });
    acts({game:'last-card',turnSeat:'3',covers:[]},[{type:'play',seat:'3'}]);
    assert.deepEqual(seats.map(seat=>seat.attributes.get('aria-current')),[undefined,'true']);
    assert.deepEqual(heard,["Fox 3's turn."]);
    acts({game:'last-card',turnSeat:'3',covers:[],question:{seats:['1']}},[{type:'pick',seat:'1'}]);
    assert.deepEqual(seats.map(seat=>seat.attributes.get('aria-current')),['true',undefined]);
    acts({game:'last-card',turnSeat:'3',covers:['pause']},[]);
    assert.ok(seats.every(seat=>!seat.attributes.has('aria-current')));
    assert.equal(table['data-current-seat'],false);
  });

  it('Last card keeps its signals on the seat whose answer\'s window is open, announces the owner of Next and keeps the answering portrait',() => {
    const seats=['1','3'].map(id=>({dataset:{p:id},attributes:new Map(),
      setAttribute(key,value){this.attributes.set(key,value);},removeAttribute(key){this.attributes.delete(key);}}));
    const portrait={cloneNode:()=>'<img src="fox.svg" alt="">',classList:{contains:()=>false}};
    const portraits={replaceChildren(...children){this.children=children;},classList:{toggle(){}}};
    const turn={textContent:''};
    const question=(read('features/managers/table/table-control-routing.js')+read('features/play-question.js')).split('  function openQuestionWindow')[0];
    const paint=runInNewContext(read('features/acting-seat.js')+question+`
      (position,actions)=>{
        const {actor,inTurn,gold}=seatSignals(position,actions);
        paintActingSeat(position,playSeat(inTurn),gold);
        paintQuestionAttribution(position,playSeat(actor));
      }
    `,{
      table:{toggleAttribute(){}},seats,seatSignals,GAME:{all:'all'},playSeat:id=>seats.find(seat=>seat.dataset.p===id),
      questionWindow:{},$:selector=>selector==='.question-portraits'?portraits:turn,
      $$:(selector,seat)=>selector==='.portrait'&&seat===seats[0]?[portrait]:[],
      word:(_,slots)=>slots.name+"'s turn.",nameOf:seat=>seat===seats[0]?'Fox':'Hare',
    });
    paint({game:'last-card',covers:[],turnSeat:'1',question:{seats:['1'],judged:true}},[{type:'next',seat:'3'}]);
    // the signals stay on the seat whose question's window is open; the announcement still names the owner of Next
    assert.deepEqual(seats.map(seat=>seat.attributes.get('aria-current')),['true',undefined]);
    assert.equal(turn.textContent,"Hare's turn.");
    assert.deepEqual(portraits.children,['<img src="fox.svg" alt="">']);
  });




  it('the suit shape gets its name from the locale',() => {
    const shape=cardTemplate.suitShape('when');
    assert.match(shape,/<svg class="sign" role="img"><title data-label="suit.when">Acorn<\/title>/);
    assert.match(shape,/<use href="#s-when">/);
  });
  it('A card keeps its physical suit and omits the question kind while the window uses the shared form', () => {
    const id = 'amazon-api-gateway/constraint-2#component-to-job';
    const raw = forest.cards.find(card=>card.id===id);
    const [projected] = areaCards([{...raw,suit:'when'}]);
    assert.match(projected.face,/href="#s-when"/);
    assert.match(projected.face,/data-label="suit.when">Acorn/);
    assert.doesNotMatch(projected.face,/data-label="kind\.|How it works/);
    assert.doesNotMatch(projected.face,/When to take it/);
    const table = {game:'last-card',phase:'question',question:{id,mode:'aloud',picks:[]},results:[]};
    const {question} = boardView({table,actions:[{type:'show'}],cards:new Map([[id,projected]]),names:{},
      word:(key,slots,count)=>siteWord(key,count),escape:String,render:lastCardBoard});
    assert.equal(question.header,'');
    assert.equal(question.suit,'when');
    assert.match(question.body,/Name the service\./);
  });

  it('A hand card that answers with its own service shows its area and no mark, as every other card does', () => {
    const record = forest.cards.find(card=>card.stripHidden);
    const [printed] = areaCards([record]);
    assert.match(printed.face,/class="caption" data-caption="area"[^>]*><span class="caption-text">[^<]+<\/span>/);
    assert.ok(printed.face.includes(forest.areaNames[record.area]));
    assert.ok(!printed.face.includes(printed.page.service));
    assert.doesNotMatch(cardTemplate.card(printedCard(record.id)),/obscured-service|unknownService/);
  });

  it('a registered question needs a prompt and a registered end needs final score rows', () => {
    const visible = {checkVisibility:()=>true,closest:()=>null};
    const prompt = {...visible,textContent:'Name the service.'};
    const row = {dataset:{place:'1',score:'0',right:'0'},querySelector:selector=>({textContent:selector==='.end-seat-name'?'Ibis':'0'})};
    const screen = {dataset:{screen:'play'}};
    const question = new Map([['main',screen],['#table',{dataset:{engine:'collect',gstate:'question'}}]]);
    const document={documentElement:{classList:{contains:()=>true},hasAttribute:()=>false},
      querySelector:selector=>question.get(selector),querySelectorAll:()=>[]};
    const reached=runInNewContext('('+reachedState.toString()+')',{document,URL,CSS:{escape:value=>value}});
    assert.equal(reached('cloudforest','cloudforest/index.html?game=collect&state=question'),false);
    question.set('#question-window #question-heading',prompt);
    question.set('#question-window :is(.question-actions button, .choices button, .letters li)',visible);
    assert.equal(reached('cloudforest','cloudforest/index.html?game=collect&state=question'),true);
    screen.dataset.screen='end';
    question.set('#end',{dataset:{seats:'2'}});
    question.set('#end-again',visible);
    question.set('#end-other',visible);
    const address='cloudforest/index.html?game=collect&screen=end&seats=2';
    assert.equal(reached('cloudforest',address),false);
    document.querySelectorAll=()=>[row,{...row,dataset:{...row.dataset,place:'2'}}];
    assert.equal(reached('cloudforest',address),true);
  });

  it('Play on returns focus to the choice that held it after the question controls remount', () => {
    const source = ['features/managers/table/table-control-routing.js','features/play-question.js'].map(read).join('\n');
    const listeners = new Map(), focused = [];
    const SECOND_CHOICE = 'Second choice';
    const heading = control('heading','Heading');
    const otherBefore = control('other-choice','Other choice');
    const choiceBefore = control('second-choice',SECOND_CHOICE);
    const choiceAfter = control('second-choice',SECOND_CHOICE);
    const otherAfter = control('other-choice','Other choice');
    const view = {scrollTop:0};
    let mounted = [otherBefore,choiceBefore];
    function control(name,label) {
      return {dataset:{},matches:()=>false,closest:selector=>selector==='.question-panel' ? {} : null,
        getAttribute:key=>key==='aria-label' ? label : null};
    }
    const state = {
      d:{addEventListener:(kind,listener)=>listeners.set(kind,listener),getElementById:()=>heading},
      QUESTION_HEADING:'question-heading',QUESTION_PANEL:'.question-panel',
      QUESTION_CONTROLS:'button,a[href]',QUESTION_BODY:'.question-body',
      $:()=>view,$$:()=>mounted,focusQuiet:element=>focused.push(element),focusPlay:element=>focused.push(element)
    };
    const restore = runInNewContext(source+'\nrestoreQuestionFocus',state);
    restore('card:question');
    listeners.get('focusin')({target:choiceBefore});
    mounted = [otherAfter,choiceAfter];
    restore('card:question',JSON.stringify([null,SECOND_CHOICE]));
    assert.equal(focused.at(-1),choiceAfter);
    restore('card:shown');
    assert.equal(focused.at(-1),heading);
  });
});

describe('Focus when the table passes the turn',()=>{
  async function turnFocus({canPlay=true,canDraw=false,hiddenFirst=false}={}) {
    const document=Object.assign(new EventTarget(),{body:{}});
    function control(thisCard) {
      const attributes=new Set();
      return Object.assign(new EventTarget(),{
        hasAttribute:name=>attributes.has(name),
        setAttribute:name=>attributes.add(name),
        removeAttribute:name=>attributes.delete(name),
        matches:selector=>selector.includes('button'),
        closest:selector=>selector==='[data-card]' ? {dataset:{card:thisCard}} : null,checkVisibility(){return !this.hidden;},scrollIntoView(){},
        focus(){document.activeElement=this;},
      });
    }
    const heading=control(), drawButton=control(), first=control('first'), second=control('second');
    first.hidden=hiddenFirst;
    const picks=canPlay ? [first,second] : [];
    drawButton.hidden=!canDraw;
    document.activeElement=canPlay ? heading : document.body;
    const noPaint=()=>{};
    document.getElementById=id=>id==='h1' ? heading : drawButton;
    const table={ownerDocument:document,dataset:{},toggleAttribute:noPaint,querySelector:()=>null,querySelectorAll:()=>picks};
    const scope={
      d:document,table,main:{dataset:{}},window:Object.assign(new EventTarget(),{ForestBoards:{focusAfterTableAction}}),
      narrow:new EventTarget(),GAME_LAST_CARD:'last-card',lastCardGame,collect:{},GAME:{flash:'flash',collect:'collect'},
      PICK:'.pick',SUITS_BUTTON:'.suits button',PAGE_HEADING:'h1',DRAW_CARD:'draw-card',C_FIG:'.c-fig',
      ANSWERS_ALOUD:'aloud',RESUMED:'resumed',reviewSetup:false,questionFocus:null,questionPhase:null,
      questionWindow:{hidden:true},playing:{actions:()=>canDraw ? [{type:'draw'}] : [{type:'play'}]},
      $:()=>({dataset:{}}),mover:()=>({dataset:{p:"two"}}),gameName:id=>id,noPaint,playDealReceipts:noPaint,closeQuestionWindow:noPaint,
      freezeTableMotion:noPaint,motionBusy:false,soundOn:false,DATA:{shared:{}},sceneOf:(_,events,{actions})=>({focus:canDraw?'deck':'first',moves:[],plates:{two:{gold:true}},signals:{actor:null},controls:actions.map(action=>({action})),pileShown:true}),paintDeckArrow:noPaint,showTableCentre:noPaint,paintPile:noPaint,paintBoardPanel:noPaint,paintPlayCover:noPaint,
      paintTableOwl:noPaint,paintActingSeat:noPaint,findActor:noPaint,layOutTable:noPaint,
      paintTableClock:noPaint,paintDecks:noPaint,paintQuestionClock:noPaint,
    };
    const source=['focus','managers/table/table-opening','managers/table/table-session-actions','managers/table/table-painting','managers/table/table-leaving'].map(file=>readFileSync(resolveSourceUrl(new URL('features/'+file+'.js',app)),'utf8')).join('\n');
    const paint=runInNewContext(source+'\npaintPlaySeats=noPaint; playTableEvent=noPaint; paintPlaying',scope);
    await paint({game:'last-card',phase:'choose',seats:['one','two'],covers:[],rules:{game:{handSize:6}}},
      [{type:'turnOpened',seat:'two'}],'next');
    return {document,first,second,drawButton};
  }

  for (const input of ['keydown','pointermove','pointerdown']) {
    it('focuses the first playable card quietly until '+input,async()=>{
      const {document,first}=await turnFocus();
      assert.equal(document.activeElement,first);
      assert.equal(first.hasAttribute('data-quiet-focus'),true);
      document.dispatchEvent(new Event(input));
      assert.equal(first.hasAttribute('data-quiet-focus'),false);
    });
  }

  it('a hidden first card passes focus to the next visible play',async()=>{
    const {document,second}=await turnFocus({hiddenFirst:true});
    assert.equal(document.activeElement,second);
    assert.ok(second.hasAttribute('data-quiet-focus'));
  });
  it('keeps the draw action reachable when the new hand has no play',async()=>{
    const {document,drawButton}=await turnFocus({canPlay:false,canDraw:true});
    assert.equal(document.activeElement,drawButton);
  });
});

it('the first rung of a ladder starting at one leaves the progress bar empty',()=>{
  const meter={},label={};
  const bar={querySelector:key=>key==='progress'?meter:label};
  const source=['features/managers/table/table-opening.js','features/managers/table/table-session-actions.js','features/managers/table/table-painting.js','features/managers/table/table-leaving.js'].map(read).join('\n');
  const paint=runInNewContext(source.slice(source.indexOf('  function paintRungBar'),source.indexOf('  function paintHandCard'))+'\npaintRungBar',{});
  const table=structuredClone(game('ladder',2,5).table);
  table.rules.game.base=1;
  for(const seat of table.seats) table.ladder.rungs[seat.id]=1;
  const actor=table.turnSeat;
  for(const [rung,expected] of [[1,0],[4,3]]){
    table.ladder.rungs[actor]=rung;
    paint(bar,tableSceneFor(table).plates[actor],table.height);
    assert.equal(meter.value,expected);
    assert.equal(meter.max,5);
  }
});
