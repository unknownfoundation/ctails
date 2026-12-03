// node --test tests/table/notice.test.mjs
// A player who cannot save the game can see and read the notice action at both widths.
import assert from 'node:assert/strict';
import {after,before,describe,it} from 'node:test';
import {openPage} from '../../scripts/look/page.mjs';
import {openTable} from './table-page.mjs';

const WIDTHS = [360,1440];
const CONTRAST_AT_LEAST = 4.5;

function readNotice() {
  const toChannels = text => text.match(/[\d.]+/g).map(Number);
  const luminance = ([r,g,b]) => {
    const [lr,lg,lb] = [r,g,b].map(channel => { const value = channel/255; return value <= 0.03928 ? value/12.92 : ((value+0.055)/1.055)**2.4; });
    return 0.2126*lr+0.7152*lg+0.0722*lb;
  };
  const notice = document.querySelector('#notice');
  const action = notice.querySelector('button');
  const face = action.querySelector(':scope > span');
  const [light,dark] = face ? [toChannels(getComputedStyle(face).color),toChannels(getComputedStyle(face).backgroundColor)].map(luminance).sort((a,b) => b-a) : [1,1];
  return {faceWords:face?.textContent.trim() ?? '',hasFace:Boolean(face),contrast:(light+0.05)/(dark+0.05)};
}

let page;
describe('The notice for a game the browser cannot save',()=>{
  before(async()=>{page = await openPage(process.env.FOREST_BROWSER_PORT);});
  after(async()=>{await page?.close();});
  for (const width of WIDTHS) {
    it('shows the words of its action on a face of their own, legible, at '+width,async()=>{
      await openTable(page,'?notice=unavailable',width);
      const found = await page.js(`(${readNotice})()`);
      assert.equal(found.hasFace,true,'the action has no face for its words');
      assert.equal(found.faceWords,'Got it');
      assert.ok(found.contrast>=CONTRAST_AT_LEAST,'the words are at '+found.contrast.toFixed(2)+':1 on their face');
    });
  }
});
