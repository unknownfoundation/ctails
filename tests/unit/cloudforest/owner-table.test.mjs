// The owners' table, rules and setup cases use the shared scene and its live controls.
import pileMarkup from '../../../src/apps/cloudforest/components/table/pile/pile.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { runInNewContext } from 'node:vm';
import { TABLE_LAYOUT } from '../../../src/apps/cloudforest/build/config.mjs';
import { layoutTable } from '../../../src/apps/cloudforest/features/table-layout.mjs';
import { parse, walk } from '../../../scripts/check/html.mjs';

const app=new URL('../../../src/apps/cloudforest/',import.meta.url);
const read=path=>readFileSync(new URL(path,app),'utf8');
const games=['last-card','collect','ladder','flash'];

it('OW.08 rule illustrations have no card or icon shadow',()=>{
  assert.match(read('components/shared/rules/rules.css'),/\.rule-picture :is\([^}]+\{[^}]*box-shadow:\s*none;[^}]*filter:\s*none/);
});

it('OW.09 card throw uses a short, soft sound without an upward sweep',()=>{
  const [turn]=JSON.parse(read('config/sounds.json')).sounds.turn;
  assert.equal(turn.kind,'soft');
  assert.ok(turn.level < 1.2 && turn.band < 900);
  assert.equal(turn.length,'--snd-tick');
  assert.equal(turn.sweepTo,undefined);
});

it('OW.10 elapsed game time shows each second in HH:MM:SS',()=>{
  const readings=[];
  const context={DATA:{shared:{timer:{signals:[],lastTicks:[]}}},table:{},
    $:()=>({}),MS_PER_S:1000,CLOCK_MINUTE:60,tableClock:()=>''};
  runInNewContext(read('features/clock.js')+
    '\npaintElapsed=(_element,reading,duration)=>capture(reading,duration);'+
    '\npaintTableClock({activeMs:751000}); paintTableClock({activeMs:752000});',
  {...context,capture:(reading,duration)=>{if (/H/.test(duration)) readings.push(reading);}});
  assert.deepEqual(readings,['00:12:31','00:12:32']);
});

it('OW.11 the revealed answer keeps the highlight and the footer gap',()=>{
  const css=read('components/table/question/question.css');
  assert.doesNotMatch(css,/\[data-revealed\][^{]*h2\.ask[^}]+background:\s*transparent/);
  assert.match(css,/\.question-window \.question-actions\s*\{[^}]*padding-block-start:\s*var\(--window-row-gap\)/);
});

it('OW.12 Ladder uses the owl’s table place, and on a wide screen its speech is placed as Last card’s',()=>{
  const css=read('components/table/table/table.css');
  assert.doesNotMatch(css,/data-engine="ladder"\] \.table-owl\s*\{/);
  assert.doesNotMatch(css,/--ladder-w/);
});

it('OW.13 every game can replay the timed speech by pressing the owl',()=>{
  const presses=read('features/presses.js');
  assert.match(presses,/if \(creature\.classList\.contains\('c-owl'\)\) showTableSpeech\(\)/);
  const speech=read('features/owl-prompt.js');
  assert.match(speech,/speech\.animate\([^;]+fill:'forwards'/);
  // OX.23 shares the branch click's cue with an automatic showing of the speech.
  assert.match(speech,/if \(soundOn\) play\('critter'\)/);
});

it('OW.14 the wide table uses the same hedgehog and mushroom places across every game and seat count',()=>{
  const box={width:1440,height:850};
  const scenes=games.flatMap(game=>[2,3,4].map(seatCount=>{
    const counts=Array(seatCount).fill(6);
    const {hedgehog,mushroom}=layoutTable(TABLE_LAYOUT,{game,seatCount,box,turn:0,counts,boardPlaces:20}).creatures;
    return {hedgehog,mushroom};
  }));
  assert.ok(scenes.every(({hedgehog,mushroom})=>hedgehog && mushroom));
  assert.deepEqual(scenes,scenes.map(()=>scenes[0]));
  assert.doesNotMatch(read('assets/drawings/stump.svg'),/moss-shade/);
});

it('OW.15 Ladder’s caption has the same width before and during the lift',()=>{
  const css=read('components/table/seat/seat.css');
  assert.match(css,/data-engine="ladder"\] \.seat \.hand:not\(\[data-hand-scroll\]\) > li:not\(:last-child\) \.caption/);
});

it('OW.16 the three hand games use the same laid tilt under overlap',()=>{
  const hands=[['outer','interior','last'],['waiting']];
  const box={width:1440,height:847};
  const poses=['ladder','collect','last-card'].map(game=>layoutTable(TABLE_LAYOUT,{game,box,seatCount:2,turn:0,counts:[3,1],hands}).seats[0].row.poses);
  assert.deepEqual(poses[0],poses[1]);
  assert.deepEqual(poses[1],poses[2]);
  assert.equal(poses[0][0].rotate,0);
  assert.ok(Math.abs(poses[0][1].rotate)>0 && Math.abs(poses[0][1].rotate)<=2);
});

it('OW.17 End the game names the existing leave action Leave',()=>{
  const locale=JSON.parse(read('locales/leave.json'));
  const common=JSON.parse(read('../../family/locales/common.json'));
  assert.equal(common.leave,'Leave');
  assert.match(read('components/table/pause/pause.mjs'),/wordSpan\('common\.leave'\)/);
  assert.equal(locale.keep,'Keep playing');
  assert.equal(locale.restart,'Restart game');
});

it('OW.18 the game button opens the first setting directly and keeps a separate Rules link',()=>{
  assert.match(read('features/setup.js'),/setGame\(op\.dataset\.game\);\s*openSet\(1,op\)/);
  // the rules are a page of their own, reached by a link on the game's card
  assert.match(read('components/setup/game-choice/game-choice.mjs'),/class="g-rules"/);
  assert.doesNotMatch(read('components/shared/rules/rules.mjs'),/class="btn r-next"/);
});

it('OW.19 the gold outline of the deck button and the front of the stack have the same transform',()=>{
  const css=read('components/shared/card/card.css');
  assert.match(css,/\.stack :is\(\.cb:nth-child\(3\), #draw-card\)\s*\{[^}]*translate/);
});

it('the visible owl reads the scene prompt even when handed retired deck fields',()=>{
  const speech={children:[],replaceChildren(...children){this.children=children;},append(child){this.children.push(child);}};
  const prompt={parentElement:{classList:{contains:()=>true}}};
  const tableScene={plates:{one:{keys:[2]}}};
  const paint=runInNewContext(read('features/owl-prompt.js')+'\npaintTableOwl',{
    tableScene,SHORT_OWL_LINE:'.owl-line',table:{},$:selector=>selector==='.owl-line' ? speech : prompt,
    topPlayCover:()=>null,boardNames:()=>({one:'One'}),findActor:()=>null,
    playingGame:{standings:()=>[{seat:'one',keys:[2]}]},
    word:(key,fields)=>key==='owl.detail.lastDeck' ? 'Last deck.' : fields?.detail ?? key,
    GAME_LAST_CARD:'last-card',GAME:{ladder:'ladder'},
    DATA:{shared:{owlVariants:{draw:['{name}: {detail}'],choose:['{name}: {detail}']}},
      owlBoardLines:{'table.draw':['Draw a card.'],'table.choose':['Choose a card.'],'table.ladder':['Choose a card.']}},
    OWL_SEED_OFFSET:0,seeded:()=>()=>0,holdTurnLight:false,
    playElement:(_tag,_class,textContent='')=>({textContent,append(...parts){this.textContent+=parts.join('');}}),
  });
  for (const [game,key,words] of [
    ['last-card','draw','Draw a card.'],['last-card','choose','Choose a card.'],
    ['ladder','choose','Choose a card.'],
  ]) {
    tableScene.owl={key,index:0,fields:{seat:'one',shortVariant:0,shortKey:game==='ladder'?game:key}};
    paint({game,seed:4,seats:[{id:'one',animals:['fox']}],lastCard:{},ladder:{drawn:0},covers:[],
      completedTurns:6,deckNote:{decksLeft:1,until:7},owl:{state:{key,index:0,fields:{seat:'one'}}}},[],'focus');
    assert.deepEqual(speech.children.map(child=>child.textContent).filter(text=>text===words || text==='Last deck.'),[words]);
    assert.doesNotMatch(prompt.textContent,/Last deck\.$/);
  }
});

it('setup opens on the configured two seats in every game that allows two, a replay and an address keeping theirs',()=>{
  const source=read('features/areas.js');
  const start=source.indexOf('  function openingSeats(');
  const body=source.slice(start,source.indexOf('\n  }\n',start)+4);
  const openingSeats=runInNewContext(body+'\nopeningSeats',{});
  const preferred=JSON.parse(read('config/site.json')).seats.chosen;
  assert.equal(preferred,'2');
  for (const allow of [['1','2','3','4'],['2','3','4']]) assert.equal(openingSeats({allow,preferred}),'2');
  assert.equal(openingSeats({allow:['1'],preferred}),'1');
  assert.equal(openingSeats({allow:['1','2','3','4'],asked:'4',preferred}),'4');
  assert.equal(openingSeats({allow:['2','3','4'],asked:'1',preferred}),'2');
  assert.equal(openingSeats({allow:['1','2'],replay:{seats:[{}]},preferred}),'1');
});

it('one moss cloud stands at the stump’s top-left and one, the front one, at the right',()=>{
  const moss=[...walk(parse(read('assets/drawings/stump.svg')))].find(node=>node.attributes?.class==='moss');
  const clouds=[...walk(moss)].filter(node=>node.name==='use');
  const x=clouds.map(cloud=>Number(/translate\((\d+) /.exec(cloud.attributes.transform)[1]));
  assert.equal(x.filter(left=>left<600).length,1);
  assert.deepEqual(clouds.filter((cloud,index)=>x[index]>600).map(cloud=>cloud.attributes.class),['m-front']);
});

it('Escape with nothing open over the table pauses it and from the pause plays on; another window keeps Escape',()=>{
  const source=read('features/presses.js');
  const start=source.indexOf('  function toggleTablePause(');
  const body=source.slice(start,source.indexOf('\n  }\n',start)+4);
  const pauseSource=read('features/pause.js');
  const coverStart=pauseSource.indexOf('  function topPlayCover(');
  const topPlayCover=pauseSource.slice(coverStart,pauseSource.indexOf('\n  }\n',coverStart)+4);
  const sent=[];
  const run=(covers,{endReason=null,hidden=false,phase='choose'}={})=>{
    sent.length=0;
    const toggle=runInNewContext(topPlayCover+body+'\ntoggleTablePause',{
      playing:{table:{covers,endReason,phase}},table:{hidden},pauseB:{},rememberTableFocus(){},
      sendPlay:type=>sent.push(type),resumePlaying:()=>sent.push('resume')});
    return [toggle(),[...sent]];
  };
  assert.deepEqual(run([]),[true,['pause']]);
  assert.deepEqual(run(['pause']),[true,['resume']]);
  assert.deepEqual(run(['leave','pause']),[false,[]]);
  assert.deepEqual(run([],{phase:'suit'}),[false,[]]);
  assert.deepEqual(run(['pause'],{phase:'suit'}),[true,['resume']]);
  assert.deepEqual(run([],{endReason:'empty-hand'}),[false,[]]);
  assert.deepEqual(run([],{hidden:true}),[false,[]]);
});

it('RM.03 Escape pause and resume return focus to the same card after the hand repaints',()=>{
  const presses=read('features/presses.js');
  const start=presses.indexOf('  function toggleTablePause(');
  const toggle=presses.slice(start,presses.indexOf('\n  }',start)+4);
  const secondId='second-card';
  const card=id=>({closest:()=>({dataset:{card:id}})});
  const active=card(secondId), remounted=card(secondId);
  const document={activeElement:active};
  const position={covers:[],endReason:null};
  const restored=[];
  const sandbox={d:document,playing:{table:position},table:{hidden:false},pauseB:{},questionWindow:{hidden:true},
    HAND_LI:'.hand > li',QUESTION_CONTROLS:'button', $$:()=>[card('first-card'),remounted],
    visiblePlayTarget:element=>Boolean(element),topPlayCover:covers=>covers.at(-1) ?? null,
    sendPlay:()=>{position.covers=['pause'];document.activeElement={};},
    resumePlaying:()=>{position.covers=[];},
  };
  const escape=runInNewContext(read('features/focus.js')+toggle+`
    visiblePlayTarget=element=>Boolean(element);
    focusPlay=element=>record(element);
    () => {
      toggleTablePause();
      toggleTablePause();
      if (tablePauseFocus) restoreTableFocus();
    }
  `,{...sandbox,record:element=>restored.push(element)});
  escape();
  assert.equal(restored[0],remounted);
  assert.deepEqual(position.covers,[]);
});

it('the answer timer under the lantern wears the timer’s glass green, and no heavier rule paints it bark',()=>{
  const css=read('components/table/pile/pile.css');
  assert.match(css,/\.heap \.time \{[^}]*background: var\(--glass\)/);
  for (const [,selector,body] of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
    if (/\.time\b/.test(selector) && /background:/.test(body)) assert.match(body,/var\(--glass\)/,selector.trim());
  }
});

it('the lantern casts only a contact shadow, centred under its base and whole inside its drawing',()=>{
  const symbol=read('assets/drawings/sprite.svg').match(/<symbol id="lantern" viewBox="0 0 (\d+) (\d+)">(.*?)<\/symbol>/s);
  const width=Number(symbol[1]);
  const [,cx,rx]=symbol[3].match(/<ellipse class="ln-shade" cx="([\d.]+)" cy="[\d.]+" rx="([\d.]+)"/).map(Number);
  const base=symbol[3].match(/<rect class="ln-metal" x="([\d.]+)" y="73" width="([\d.]+)"/).slice(1).map(Number);
  assert.equal(cx,base[0]+base[1]/2);
  assert.ok(cx-rx>=0 && cx+rx<=width);
});

it('the corner’s suit sign is filled in its card’s colour with white lines and stands off the tab’s lower edge',()=>{
  const sprite=read('assets/drawings/sprite.svg');
  for (const suit of ['leaf','cone','acorn','mushroom']) {
    const symbol=sprite.match(new RegExp('<symbol id="s-'+suit+'".*?</symbol>','s'))[0];
    assert.ok(symbol.includes('class="suit-shape" data-suit="'+suit+'"'),suit);
  }
  const css=read('components/shared/card/card.css');
  assert.match(css,/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/);
  assert.match(css,/\.last-card-face \.corner \{[^}]*padding-block-end:/);
});

it('Flash’s kinds wear the suit of their colour: what a cone, how a leaf, when an acorn, which a mushroom',()=>{
  const sprite=read('assets/drawings/sprite.svg');
  for (const [kind,suit] of [['what','cone'],['how','leaf'],['when','acorn'],['which','mushroom']]) {
    assert.match(sprite,new RegExp('<symbol id="s-'+kind+'" viewBox="0 0 24 24"><use href="#s-'+suit+'"/></symbol>'),kind);
  }
  const css=read('components/shared/card/card.css');
  for (const [kind,suit] of [['what','cone'],['how','leaf'],['when','acorn'],['which','mushroom']]) {
    assert.match(css,new RegExp('\\[data-suit="'+suit+'"\\] \\{ --c: var\\(--'+kind+'\\);'),suit);
  }
});

it('a joker’s corner is a star alone, on Last card and Collect, while its spoken name stays Joker',async()=>{
  const words=JSON.parse(read('locales/card.json'));
  assert.equal(words.jokerMark,'★');
  const {lastCardFace}=await import(new URL('components/shared/card/last-card-face.mjs',app));
  const {collectFace}=await import(new URL('components/table/game-collect/collect-face.mjs',app));
  const word=key=>({'card.jokerMark':'★','card.joker':'Joker'})[key] ?? key;
  const escape=text=>String(text);
  const last=lastCardFace({id:'j1',rank:'joker',kind:'joker',artId:'moth'},
    {deck:{playSuits:['cone','leaf']},rule:{},word,suitWord:()=>'card.jokerArt.moth',escape});
  const collect=collectFace({id:'j2',kind:'joker',rank:'joker',artId:'moth'},{word,suitWord:()=>'',escape});
  for (const face of [last,collect]) {
    const corner=face.match(/<span class="corner">(.*?)<\/span><span class="field">/)[1];
    assert.match(corner,/^<b class="rk"[^>]*>★<\/b>$/);
  }
});

it('the deck count stays inside the front back and the follow disc belongs to the pile',()=>{
  const nodes=[...walk(parse(pileMarkup()))];
  const parentOf=label=>nodes.find(node=>node.attributes?.class?.split(' ').includes(label)).parent.attributes.class;
  assert.equal(parentOf('deck-left'),'stack');
  assert.ok(!nodes.some(node=>node.attributes?.class?.includes('sp-suit')));
});

it('every owl line is set in one face and weight: the cloud sets it, and no line inside sets its own',()=>{
  const css=read('components/table/table/table.css');
  // the table's owl and the pause's owl speak in one bubble, set in one place
  assert.match(css,/:is\(\.table-speech > p, \.pause-bubble\) \{[^}]*font: 700 /);
  for (const [,selector,body] of css.matchAll(/([^{}]*)\{([^}]*)\}/g)) {
    if (/\.(owl-line|owl-prompt|owl-words)\b/.test(selector)) assert.doesNotMatch(body,/font(-weight|-family)?:/,selector.trim());
  }
});

it('every owl line, the deal’s and any without a short form included, is shown in the one visible line with the seat\u2019s portrait for its name',()=>{
  const visible={replaceChildren(...nodes){this.nodes=nodes;}},prompt={};
  const t={starter:'a',seats:[{id:'a',animals:['fox']},{id:'b',animals:['owl']}],question:{seats:['b']}};
  const page=runInNewContext(read('features/owl-prompt.js')+'\nshowTableSpeech=()=>{};({paintDealOwl,paintShortOwl})',{
    table:{},SHORT_OWL_LINE:'.owl-line',$:selector=>selector==='.owl-line'?visible:prompt,
    tableScene:{dealOwl:{key:'dealing',index:0}},boardNames:()=>({a:'Fox'}),
    DATA:{shared:{owlVariants:{dealing:['{name} deals.'],question:['{answerer} answers.']}},owlBoardLines:{}},
    playElement:(tag,cls,textContent)=>({tag,cls,textContent}),
  });
  page.paintDealOwl(t);
  assert.deepEqual(visible.nodes.map(node=>node.src ?? node.textContent),['../family/animals/fox.svg',' deals.']);
  page.paintShortOwl(t,{key:'question',index:0,fields:{}},{actor:'a',fields:{answerer:'Owl'}});
  assert.deepEqual(visible.nodes.map(node=>node.src ?? node.textContent),['../family/animals/owl.svg',' answers.']);
  assert.equal(visible.nodes[0].alt,'Owl');
});

it('every suit sign, the deck\u2019s badge and the owl\u2019s cloud included, is filled in its suit\u2019s colour with white lines',()=>{
  assert.match(read('components/shared/card/card.css'),/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/);
});

it('S1.07 the hand rise follows hover or visible keyboard focus',()=>{
  const css=read('components/table/seat/seat.css');
  assert.doesNotMatch(css,/[^{}]*:focus-within[^{}]*\{[^}]*--raise/);
  assert.match(css,/:hover,\s*:has\(\.pick:focus-visible\)\)[^{]*\{[^}]*--raise/);
});

it('the shared seat stylesheet leaves the deck controls to their owning stylesheet',()=>{
  assert.doesNotMatch(read('components/table/seat/seat.css'),/#draw-card\b/);
  const deckControls=read('components/table/game-collect/collect.css');
  assert.match(deckControls,/#draw-card:focus-visible/);
  assert.match(deckControls,/#draw-card:enabled[^{}]*\{[^}]*--edge-play/);
});

it('S1.08 enabled faces in a hand and the current plate use the playable edge; an action card\'s rim steps inside it; Flash\'s board carries none',()=>{
  const css=read('components/table/seat/seat.css');
  for (const selector of ['.pick:enabled > .card','.seat[aria-current="true"] .plate']) {
    assert.ok(css.split('}').some(rule=>rule.split('{').at(-2)?.includes(selector) &&
      rule.includes('outline: var(--edge-play) solid var(--gold)')),selector);
  }
  assert.match(css,/\.pick:enabled > \.last-card-face:has\(\.effect-corner\)::before \{ inset: var\(--edge-play\); \}/);
  assert.match(read('components/table/game-flash/game-flash.css'),/\.table\[data-game="flash"\] \.card \{ outline: none; \}/);
});

it('S1.14 free-standing signs inherit their suit fill and white line',()=>{
  const css=read('components/shared/card/card.css');
  for (const [file,suits] of [['sprite',['cone','leaf','acorn','mushroom']]]) {
    const drawing=read('assets/drawings/'+file+'.svg');
    for (const suit of suits) {
      const symbol=drawing.match(new RegExp('<symbol id="s-'+suit+'".*?</symbol>','s'))[0];
      assert.ok(symbol.includes('class="suit-shape" data-suit="'+suit+'"'),file+' '+suit);
    }
  }
  assert.match(css,/\.suit-shape \{ fill: var\(--c\); stroke: var\(--paper\); \}/);
  assert.match(read('components/table/pile/pile.mjs'),/data-suit=.*suitShape/);
  assert.match(read('features/end.js'),/rank.dataset.suit = suit;[\s\S]*?class="sign"/);
});
