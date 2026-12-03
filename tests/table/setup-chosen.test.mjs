// node --test tests/table/setup-chosen.test.mjs
// "Set the table": a chosen area and a chosen setting wear one "chosen" ground on both steps, and it is not the main action's ground;
// Start (and Next) alone wear the accent.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {sleep} from '../lib/browser.mjs';
import {openTable} from './table-page.mjs';

const WIDTHS = [360,1440];
// the first step ("Your table") and the second ("The game"), each with the main action it ends in
const STEPS = [['Your table','?step=2','.set-next'],['The game','?step=3&game=last-card','.set-start']];
const OPAQUE = /^rgb\(/;

// run in the page: the ground of every chosen option of the visible step, and of the step's main action
function readGrounds(mainAction) {
  const visible = element => element.checkVisibility();
  const settings = [...document.querySelectorAll('.set-choice:has(input:checked) > span')].filter(visible)
    .map(face => ({kind:'setting',ground:getComputedStyle(face).backgroundColor}));
  const areas = [...document.querySelectorAll('.set .chip[aria-pressed="true"]')].filter(visible)
    .map(chip => ({kind:'area',ground:getComputedStyle(chip.querySelector(':scope > span'),'::after').backgroundColor}));
  const action = document.querySelector(mainAction);
  return {chosen:[...settings,...areas],main:getComputedStyle(action.querySelector(':scope > span')).backgroundColor};
}

let page;
describe('The chosen options of the setup',()=>{
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const [game,way,length] of [['last-card','pick'],['collect','pick'],['ladder','pick',10],['flash','aloud']]) {
    it('F08 opens '+game+' at its first setting with its default answer mode, timer and any game setting',async()=>{
      await openTable(page,'',1440);
      assert.ok(await page.press(`document.querySelector('.g-open[data-game="${game}"]')`));
      for (let attempt=0;attempt<100 && !await page.js('document.querySelector("#set").open');attempt++) await sleep(30);
      assert.equal(await page.js('document.querySelector("#set").open'),true);
      assert.ok(await page.press('document.querySelector(".set-next")'));
      assert.equal(await page.js('document.querySelector("#set").dataset.page'),'2');
      const chosen = await page.js(`Object.fromEntries(['answers','timer','length'].map(name =>
        [name,document.querySelector('#set input[name="'+name+'"]:checked')?.value]))`);
      assert.deepEqual(chosen,{answers:way,timer:'120',...(length===undefined ? {} : {length:String(length)})});
      if (game==='flash') {
        assert.ok(await page.press('document.querySelector(".set-back")'));
        assert.ok(await page.press('document.querySelector("#set label:has(input[name=seats][value=\'3\'])")'));
        assert.ok(await page.press('document.querySelector(".set-next")'));
        assert.equal(await page.js("document.querySelector('#set .len').hidden"),true);
        assert.equal(await page.js("document.querySelector('#set input[name=captions]').checked"),true);
      }
      assert.deepEqual(page.errors(),[]);
    });
  }
  for (const width of WIDTHS) for (const [step,query,mainAction] of STEPS) {
    it('wear one ground on "'+step+'", and the main action wears another, at '+width,async()=>{
      await openTable(page,query,width);
      const {chosen,main} = await page.js(`(${readGrounds})(${JSON.stringify(mainAction)})`);
      assert.ok(chosen.length>0,'the step shows a chosen option');
      assert.ok(chosen.every(option => OPAQUE.test(option.ground)),JSON.stringify(chosen));
      assert.equal(new Set(chosen.map(option => option.ground)).size,1,'two grounds among '+JSON.stringify(chosen));
      assert.ok(!chosen.some(option => option.ground===main),'a chosen option wears the main action\'s ground '+main);
    });
  }
  for (const width of WIDTHS) for (const game of ['last-card','collect','ladder','flash']) {
    it('F07 centres Play on and keeps The deck visible on one line in '+game+' rules at '+width,async()=>{
      const table = { 'last-card':'?state=choose', collect:'?game=collect&state=ready',
        ladder:'?game=ladder&state=choose', flash:'?game=flash&state=pick' };
      await openTable(page,table[game],width);
      assert.ok(await page.press("document.querySelector('#rules-open')"));
      for (let attempt=0;attempt<100 && !await page.js("document.querySelector('#rules').open");attempt++) await sleep(30);
      assert.equal(await page.js("document.querySelector('#rules').open"),true);
      const result=await page.js(`(() => {
        const button=document.querySelector('#rules .r-play');
        const label=button.querySelector('[data-label="act.resume"]');
        const range=document.createRange();
        range.selectNodeContents(label);
        const lines=[...range.getClientRects()];
        const face=button.firstElementChild.getBoundingClientRect();
        const deck=document.querySelector('#rules .r-deck');
        const deckLabel=deck.querySelector('span');
        range.selectNodeContents(deckLabel);
        const deckLines=[...range.getClientRects()].filter(line=>line.width && line.height);
        const centre=box=>(box.left+box.right)/2;
        return {text:label.textContent,lines:lines.length,fits:lines.every(line=>line.left>=face.left && line.right<=face.right),
          centreOffset:Math.abs(centre(lines[0])-centre(face)),deckText:deckLabel.textContent.trim(),
          deckVisible:deck.checkVisibility({visibilityProperty:true,opacityProperty:true}),deckLines:deckLines.length};
      })()`);
      assert.equal(result.text,'Play on');
      assert.equal(result.lines,1,JSON.stringify(result));
      assert.equal(result.fits,true);
      assert.ok(result.centreOffset<=1,JSON.stringify(result));
      assert.equal(result.deckText,'The deck');
      assert.ok(result.deckVisible,'The deck link is visible');
      assert.equal(result.deckLines,1,'The deck label occupies one text line');
    });
  }
  it('has chosen areas as well as chosen settings on the second step, so the one ground is read on both',async()=>{
    await openTable(page,STEPS[1][1],WIDTHS[1]);
    const {chosen} = await page.js(`(${readGrounds})(${JSON.stringify(STEPS[1][2])})`);
    assert.ok(chosen.some(option => option.kind==='area') && chosen.some(option => option.kind==='setting'));
  });
});
