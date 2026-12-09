// Exercise Forest’s pause, resume and visibility handlers for live and review tables.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import { focusAfterTableAction } from '../../../src/cloudforest/managers/table/table-focus.mjs';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

const features = new URL('../../../src/cloudforest/', import.meta.url);
const scripts = ['managers/table/pause.js', 'managers/table/about-sheet.js', 'managers/table/table-opening.js','managers/table/table-session-actions.js','managers/table/table-painting.js','managers/table/table-leaving.js', 'managers/table/table-control-routing.js','managers/table/question-window.js'].map(name =>
  readFileSync(resolveSourceUrl(new URL(name,features)), 'utf8')).join('\n');

function element(dataset = {}) {
  const events = new EventEmitter();
  return { dataset, addEventListener: events.on.bind(events), dispatch: events.emit.bind(events) };
}

function question(playing) {
  const d = element();
  const table = element({ game: 'ladder', gstate: 'question' });
  const rules = element();
  const nodes = { dim: element(), rules, clear:element() };
  d.documentElement = {classList:{replace(){}}};
  d.getElementById = id => nodes[id];
  const noop = () => {};
  runInNewContext(scripts, {
    onKey: noop, observeKeyboardInput:noop, LEAVE_DIALOG:'#leave',PAUSE_ART:'.pause-art', playing, d, table, motionBusy:false,window: element(), narrow: element(), main: { dataset: { screen: 'play' } },
    GAME_LAST_CARD:'last-card',lastCardGame: {}, collect: {}, ladder: {}, flash: {},
    $: () => null, $$: () => [],
    COVER_PAUSED: 'paused', HAND_TOGGLE:'.hand-toggle', STATE_QUESTION: 'question', PAUSE_CONTROLS: '#pause',
    RULES_OPEN:'rules-open', PAUSE_RULES:'[data-paused-tool="rules"]', RESUME_CONTROL:'[data-go="resume"]', CRITTER: '.critter', DECK_STACK: '.deck', END_GAME: 'over', PAUSE_END:'[data-paused-tool=end]', reviewSetup: false,
    bindReadingSheet:noop, soundOn: false, pausedIs: noop, release: noop, giveBack: noop, rememberTableFocus: noop,
    showGameProblem(error) { throw error; },
  });
  return { d, table, rules };
}

function liveTable(covers = []) {
  const sent = [];
  const actions = ['pause', 'resume', 'hide', 'visible'].map(type => ({ type }));
  const playing = { table: { covers }, actions: () => actions, async send(action) { sent.push(action.type); },
    async visibility(hidden) { sent.push(hidden); } };
  return { ...question(playing), sent };
}

describe('Forest pause controls', () => {
  it('sends Pause and then Play on from the table button to the live game', () => {
    const covers = [];
    const { d, table, sent } = liveTable(covers);
    const button = { matches: selector => selector === '#pause', closest: () => null };
    const click = { target: { closest: selector => selector.startsWith('.c-dialog') || selector === '#page-notices' ? null : button }, stopImmediatePropagation() {}, preventDefault() {} };
    d.dispatch('click', click);
    assert.deepEqual(sent, ['pause']);
    covers.push('pause');
    table.dataset.cover = 'paused';
    d.dispatch('click', click);
    assert.deepEqual(sent, ['pause', 'resume']);
  });

  it('AF.04 hands hiding and returning to the tab to the live game', () => {
    const { d, table, sent } = liveTable();
    d.hidden = true;
    d.dispatch('visibilitychange');
    assert.deepEqual(sent, [true]);
    assert.equal(table.dataset.cover, undefined);
    d.hidden = false;
    d.dispatch('visibilitychange');
    assert.deepEqual(sent, [true, false]);
  });

  it('hands focus back to the same card when the pause button takes focus and the card remounts',()=>{
    const selector='.hand > li';
    const card=id=>({dataset:{},checkVisibility:()=>true,matches:()=>false,hasAttribute:()=>true,
      closest:key=>key===selector ? {dataset:{card:id}} : null,focus(){d.activeElement=this;},scrollIntoView() {}});
    const first=card('first'), replacement=card('first'), second=card('second');
    const pause={closest:()=>pause};
    const d={activeElement:first};
    const run=runInNewContext(readFileSync(resolveSourceUrl(new URL('managers/table/focus.js',features)),'utf8')+'\n({recordPointerPause,rememberTableFocus,restoreTableFocus})',{
      d,questionWindow:null,table:{dataset:{}},HAND_LI:selector,END_GAME:'over',QUESTION_CONTROLS:'button,a[href]',
      $$:()=>[second,replacement],narrow:{matches:false},pauseB:pause
    });
    run.recordPointerPause({target:pause});
    d.activeElement=pause;
    run.rememberTableFocus(pause,{detail:1});
    run.restoreTableFocus();
    assert.equal(d.activeElement,replacement);
  });

  for (const remembered of ['pause button','remounted card','missing card']) {
    it('Play on during a deal restores visible focus after a pause on the '+remembered,async()=>{
      const d=new EventTarget();
      d.body={};
      const table={ownerDocument:d,dataset:{},querySelector:()=>null};
      const hand='.hand > li';
      function button(id) {
        const row=id && {dataset:{card:id}};
        return {dataset:{},visible:true,closest:selector=>selector==='#table'?table:
          [hand,'[data-card]'].includes(selector)?row:null,
          checkVisibility(){return this.visible;},matches:selector=>selector.includes('button'),
          hasAttribute:()=>true,focus(){d.activeElement=this;},scrollIntoView(){}};
      }
      const pause=button(),first=button('first'),old=button('second'),second=button('second');
      const mounted=remembered==='missing card'?[first]:[first,second];
      table.querySelectorAll=()=>mounted;
      d.getElementById=id=>id==='draw-card'?null:pause;
      const scene={moves:[],cues:[],focus:'first'};
      const paint=runInNewContext(['managers/table/focus.js','managers/table/table-opening.js','managers/table/table-session-actions.js','managers/table/table-painting.js','managers/table/table-leaving.js'].map(name=>
        readFileSync(resolveSourceUrl(new URL(name,features)),'utf8')).join('\n')+`
        readScene=()=>scene;
        ({rememberTableFocus,paintPlaying})`,{
        d,table,scene,window:Object.assign(new EventTarget(),{CTales: { forestBoards:{focusAfterTableAction} }}),
        narrow:new EventTarget(),pauseB:pause,HAND_LI:hand,QUESTION_CONTROLS:'button,a[href]',
        PICK:'.pick',DRAW_CARD:'draw-card',PAGE_HEADING:'h1',SUITS_BUTTON:'.suits button',
        COVER_ACTIONS:['pause','resume'],RESUMED:'resumed',motionBusy:true,soundOn:false,
        $$:()=>mounted,mover:()=>table,questionWindow:{hidden:true},freezeTableMotion(){},
        paintPlayCover(t){table.dataset.cover=t.covers[0]??'';d.activeElement=t.covers.length?cover:d.body;},
      });
      const cover=button(),position={game:'last-card',phase:'choose',rules:{game:{handSize:6}}};
      d.activeElement=remembered==='pause button'?pause:old;
      paint.rememberTableFocus(pause);
      await paint.paintPlaying({...position,covers:['pause']},[{type:'covered'}],'pause');
      assert.equal(d.activeElement,cover);
      old.visible=false;
      await paint.paintPlaying({...position,covers:[]},[{type:'resumed'}],'resume');
      assert.equal(d.activeElement,remembered==='pause button'?pause:remembered==='missing card'?first:second);
      assert.ok(d.activeElement.checkVisibility());
    });
  }

  it('leaves the table unchanged when a tab has no game to pause', () => {
    const { d, table } = question(null);
    d.hidden = true;
    d.dispatch('visibilitychange');
    assert.equal(table.dataset.cover, undefined);
  });
});
