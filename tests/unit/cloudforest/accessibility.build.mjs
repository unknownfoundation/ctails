// Check control focus, announcements, forced colours and fallback markup across Forest’s screens.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {runInNewContext} from 'node:vm';
import {pages} from '../../../src/apps/cloudforest/components/shared/page/page.mjs';
import {tableWords} from '../../../src/apps/cloudforest/components/shared/script-words/script-words.mjs';

const app = new URL('../../../src/apps/cloudforest/',import.meta.url);
const read = path => readFileSync(new URL(path,app),'utf8');
const built = file => read('dist/cloudforest/'+file);
const feature = name => read('features/'+name+'.js');
const index = pages()['index.html'];
const words = {...JSON.parse(index.match(/id="words">([^<]+)/)[1]),...tableWords()};
const word = (key,slots={}) => words[key].one.replace(/\{(\w+)\}/g,(_,k)=>slots[k]);
const forced = css => [...css.matchAll(/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map(m=>m[1]).join('\n');
const sheet = path => read('components/'+path+'.css');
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
    const question = sheet('table/question/question');
    assert.match(question,/\.question-window\s*\{[^}]*box-shadow: var\(--window-shadow-on-wood\)/);
    assert.doesNotMatch(question,/::after\s*\{[^}]*background: var\(--question-veil\)/);
  });
  it('2 the answer clock warns only under the chosen time, announces a warning once, and offers no control to add time',()=>{
    const SIGNALS=[60,30,10], MS=1000;
    const heard=[],scope={dataset:{}},table={dataset:{}};
    const time={setAttribute:quiet},region={textContent:'',removeAttribute:quiet,classList:{toggle:quiet}};
    const runtime={PILE_TIME:'.heap .time',TIMER_SETTING:'.t-set',table,word,DATA:{shared:{timer:{signals:SIGNALS,lastTicks:[10,9,8,7,6,5,4,3,2,1]}}},CLOCK_MINUTE:60,
      GAME:{all:'all'},MS_PER_S:MS,questionWindow:scope,$:s=>s==='.heap .time'?time:null,$$:s=>s==='.t-word'?[region]:[],
      tell:s=>heard.push(s),lantern:null,LOOK:{},signalAt:(seconds,signals)=>signals.find(s=>seconds<=s),answerSecondsOf:ms=>ms/MS,
      clockFigure:s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),CLOCK_FIGURE:'.t-fig .s0'};
    const paint=runInNewContext(feature('clock')+'\npaintQuestionClock',runtime);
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
    assert.doesNotMatch(feature('clock')+feature('play-table')+feature('play-question'),/data-extend|extendTime|answerExtended|timer\.extend/);
    assert.doesNotMatch(built('cloudforest.css')+built('components.css')+built('screens.css')+built('table.css'),
      /(?:[.#]|\[data-)(?:t-extend|extend[-\w]*|add-minute|one-more-minute)\b/i);
  });
  it('3 selected controls keep a distinct system-colour mark and buttons retain an edge',()=>{
    for (const [file,selector] of [['table/question/question','.choice-item'],['setup/table-setup/table-setup',':checked'],
      ['table/seat/seat','[data-playable]']]) {
      const css=forced(sheet(file));
      assert.ok(css.includes(selector) && /Highlight|SelectedItem/.test(css),file+' '+selector);
    }
    assert.match(forced(sheet('shared/button/button')), /ButtonText/);
    assert.match(forced(read('../../family/components/bar/bar.css')), /CanvasText/);
  });
  it('4 a phone hand card scrolls along both axes and the end scrolls to the top',()=>{
    const calls=[];
    const card={hasAttribute:()=>true,matches:()=>true,focus:quiet,scrollIntoView:o=>calls.push({...o})};
    runInNewContext(feature('focus')+'\nfocusQuiet(card)',{card,narrow:{matches:true},PICK:'.pick'});
    assert.deepEqual(calls,[{block:'nearest',inline:'nearest'}]);
    assert.match(feature('end').split('async function showPlayReport')[1],/window\.scrollTo\(\{top:0,behavior:'instant'\}\)/);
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
    for (const [file,selector,axis] of [['setup/table-setup/table-setup','.draw-name','inline'],['shared/page/page','.skip','block']]) {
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
  it('12 firefly drift finishes within five seconds',()=>{
    const css=built('cloudforest.css')+built('screens.css')+built('table.css');
    function millis(token) {
      const value=css.match(new RegExp(token+':\\s*([^;}]+)'))[1].trim();
      if (/^\d+ms$/.test(value)) return parseInt(value);
      const refs=value.match(/var\((--[\w-]+)\)/);
      return millis(refs[1])*Number(value.match(/\*\s*(\d+)/)?.[1]??1);
    }
    for (const [name,tokens] of [['drift',['--dur-fly-a','--dur-fly-b']]]) {
      const rule=css.match(new RegExp('animation:\\s*'+name+' ([^;}]+)'))[1];
      const count=rule.match(/\s(\d+)(?:\s|$)/)?.[1]??1;
      assert.ok(!rule.includes('infinite') && tokens.every(token=>millis(token)*count<=5000),name);
    }
  });
  it('13 the question owns the clock reading and setup has no card counts',()=>{
    assert.match(feature('core'), /PILE_TIME = '\.heap \.time'/);
    assert.match(feature('clock'), /\$\(PILE_TIME,table\)\.setAttribute\('aria-hidden'/);
    const chip=index.match(/<button[^>]+data-area="all"[\s\S]+?<\/button>/)[0];
    assert.doesNotMatch(chip,/ cards</);
  });
});
