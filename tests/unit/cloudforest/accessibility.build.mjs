// Check control focus, announcements, forced colours and fallback markup across Forest’s screens.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {runInNewContext} from 'node:vm';
import {pages} from '../../../src/cloudforest/build/page.mjs';
import {selectTableWords as tableWords} from '../../../src/cloudforest/build/script-words.mjs';

const app = new URL('../../../src/cloudforest/',import.meta.url);
const read = path => readFileSync(resolveSourceUrl(new URL(path,app)),'utf8');
const built = file => read('../apps/cloudforest/dist/cloudforest/'+file);
const feature = name => (name==='play-question' ? ['managers/table/table-control-routing.js', 'managers/table/question-window.js'] : name==='play-table' ? ['managers/table/table-opening.js', 'managers/table/table-session-actions.js', 'managers/table/table-painting.js', 'managers/table/table-leaving.js'] : [name]).map(part=>read(part)).join('\n');
const index = pages()['index.html'];
const words = {...JSON.parse(index.match(/id="words">([^<]+)/)[1]),...tableWords()};
const word = (key,slots={}) => words[key].one.replace(/\{(\w+)\}/g,(_,k)=>slots[k]);
const forced = css => [...css.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map(m=>m[1]).join('\n');
const sheet = path => read(path);
const quiet = ()=>{};
describe('Forest accessibility review',()=>{
  it('T.27 keeps the setup actions in the footer and the question shadow over the unobscured table',()=>{
    for (const id of ['set']) {
      const dialog = index.match(new RegExp('<dialog[^>]+id="'+id+'"[\\s\\S]*?</dialog>'))[0];
      const header = dialog.match(/<header[\s\S]*?<\/header>/)[0];
      const footer = dialog.match(/<footer[\s\S]*?<\/footer>/)[0];
      assert.doesNotMatch(header,/<button\b/);
      assert.match(footer,/family-sheet-actions/);
    }
    assert.doesNotMatch(index,/<dialog[^>]+id="rules"/,'the rules are a page of their own, not a window');
    const question = sheet('views/table/question.css');
    assert.match(question,/\.question-window\s*\{[^}]*box-shadow: var\(--window-shadow-on-wood\)/);
    assert.doesNotMatch(question,/::after\s*\{[^}]*background: var\(--question-veil\)/);
  });
  it('2 the answer clock warns only under the chosen time, announces a warning once, and offers no control to add time',()=>{
    const SIGNALS=[60,30,10], MS=1000;
    const heard=[],scope={dataset:{}},table={dataset:{}};
    const region={textContent:'',removeAttribute:quiet,classList:{toggle:quiet}};
    const runtime={table,word,DATA:{shared:{timer:{signals:SIGNALS,lastTicks:[10,9,8,7,6,5,4,3,2,1]}}},CLOCK_MINUTE:60,
      GAME:{all:'all'},MS_PER_S:MS,questionWindow:scope,$$:s=>s==='.t-word'?[region]:[],
      tell:s=>heard.push(s),lantern:null,LOOK:{},signalAt:(seconds,signals)=>signals.find(s=>seconds<=s),answerSecondsOf:ms=>ms/MS,
      clockFigure:s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),CLOCK_FIGURE:'.t-fig .s0'};
    const paint=runInNewContext(feature('managers/table/clock-display.js')+'\npaintQuestionClock',runtime);
    const position=(totalSeconds,leftSeconds)=>({game:'last-card',question:{revealed:false},answerMs:totalSeconds*MS,answerLeftMs:leftSeconds*MS});
    // a one-minute answer has no one-minute warning at its start; the first warning is the next one down
    paint(position(60,60),[]);
    assert.equal(scope.dataset.signal,'0');
    assert.deepEqual(heard,[]);
    paint(position(60,30),[{type:'signal',seconds:30}]);
    assert.equal(scope.dataset.signal,'30');
    assert.deepEqual(heard,['30 s left']);
    // a two-minute answer warns at its first minute left
    paint(position(120,120),[]);
    assert.equal(scope.dataset.signal,'0');
    paint(position(120,60),[{type:'signal',seconds:60}]);
    assert.equal(scope.dataset.signal,'60');
    assert.deepEqual(heard,['30 s left','1 min left']);
    paint(position(120,11),[]);
    assert.equal(scope.dataset.signal,'30');
    paint(position(120,10),[{type:'tick',seconds:10}]);
    assert.equal(scope.dataset.signal,'10');
    assert.equal(region.textContent,'10 s left');
    paint(position(120,1),[{type:'tick',seconds:1}]);
    assert.equal(scope.dataset.signal,'10');
    assert.equal(region.textContent,'1 s left');
    assert.deepEqual(heard,['30 s left','1 min left']);
    assert.equal(Object.hasOwn(runtime,'EXTEND_BUTTON'),false);
    assert.doesNotMatch(feature('managers/table/clock-display.js')+feature('play-table')+feature('play-question'),/data-extend|extendTime|answerExtended|timer\.extend/);
    assert.doesNotMatch(built('cloudforest.css')+built('components.css')+built('screens.css')+built('table.css'),
      /(?:[.#]|\[data-)(?:t-extend|extend[-\w]*|add-minute|one-more-minute)\b/i);
  });
  it('3 selected controls keep a distinct system-colour mark and buttons retain an edge',()=>{
    for (const [file,selector] of [['views/table/question.css','.choice-item'],['views/setup/table-setup.css',':checked'],
      ['views/table/seat.css','[data-playable]']]) {
      const css=forced(sheet(file));
      assert.ok(css.includes(selector) && /Highlight|SelectedItem/.test(css),file+' '+selector);
    }
    assert.match(forced(sheet('views/button.css')), /ButtonText/);
    assert.match(forced(read('../shared/views/navigation/site-bar.css')), /CanvasText/);
  });
  it('4 a phone hand card scrolls along both axes and the end scrolls to the top',()=>{
    const calls=[];
    const card={hasAttribute:()=>true,matches:()=>true,focus:quiet,scrollIntoView:o=>calls.push({...o})};
    runInNewContext(feature('managers/table/focus.js')+'\nfocusQuiet(card)',{card,narrow:{matches:true},PICK:'.pick'});
    assert.deepEqual(calls,[{block:'nearest',inline:'nearest'}]);
    assert.match(feature('managers/table/ending.js').split('async function showPlayReport')[1],/window\.scrollTo\(\{top:0,behavior:'instant'\}\)/);
  });
  it('6 About starts as document content and every page loads its fallback stylesheet',()=>{
    assert.doesNotMatch(index.match(/<dialog[^>]*id="about"[^>]*>/)[0],/aria-modal/);
    assert.match(index,/<noscript>[\s\S]*?JavaScript[\s\S]*?<\/noscript>/);
    for (const html of Object.values(pages())) {
      const rules=[...html.matchAll(/href="([^"/]+\.css)"/g)].map(m=>built(m[1])).join('');
      assert.match(rules,/\.family-sheet-reading\[open\]:not\(:modal\)\s*\{[^}]*position:\s*static/);
      assert.match(rules,/\.no-js [^{]*button[^{]*\{[^}]*display:\s*none/);
    }
  });
  it('9 Another name and the skip link have a full target',()=>{
    for (const [file,selector,axis] of [['views/setup/table-setup.css','.draw-name','inline'],['views/page.css','.skip','block']]) {
      const rules=sheet(file).split('}').filter(rule=>rule.split('{')[0].includes(selector)).join('');
      assert.ok(rules.includes('min-'+axis+'-size: var(--target)'),selector);
    }
  });
  it('10 phone product names use the family size',()=>{
    const styles=built('cloudforest.css')+built('components.css');
    assert.match(styles,/--fam-name-(?:size|phone):\s*var\(--[^)]+\)/);
  });
  it('11 pause and sleep covers name Play on',()=>{
    const cover=JSON.parse(read('locales/cover.json'));
    assert.doesNotMatch(cover.slept,/Play on/);
    assert.match(built('parts/table.js'), /data-label=\\"act.resume/);
  });
  it('13 the question owns the clock reading and setup has no card counts',()=>{
    const pile = read('views/table/pile.mjs');
    assert.doesNotMatch(pile,/class="time"|class="t-set"/);
    assert.match(read('views/table/question.mjs'),/role="timer"/);
    const chip=index.match(/<button[^>]+data-area="all"[\s\S]+?<\/button>/)[0];
    assert.doesNotMatch(chip,/ cards</);
  });
});
