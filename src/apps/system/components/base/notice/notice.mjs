// Sample the two notice kinds across the product palettes.
import { T, productWord } from '../../../build/locales.mjs';
import { has } from '../../../build/content.mjs';
import { dresses } from '../../sheet/dresses/dresses.mjs';
import { sub } from '../../sheet/sections/sections.mjs';
import { renderNoticeSpecimen } from '../../../../../family/components/notice/notice.mjs';

const NOTICE = 'notice';
const specimens = {
  cloudsoup: [['error', 'search.failed'], ['info', 'notice.fixture.soup']],
  cloudballoon: [['error', 'notice.questions']],
  cloudforest: [['info', 'notice.store']],
  cloudsunset: [['error', 'notice.fixture.sunsetError'], ['info', 'notice.fixture.sunsetInfo']],
};

function body(product) {
  return `<div class="notice-specimens">${specimens[product.id].map(([kind, key]) => renderNoticeSpecimen({
    kind, words: key.startsWith('notice.fixture.') ? T(key) : productWord(product.id, key),
    word: T, label: T('notice.' + kind),
  })).join('')}</div>`;
}

const noticePart = () => sub('b-notice', T('notice.heading'), T('notice.lead'), dresses(has(NOTICE), body,
  { swipe: 'sheet.swipe.three', label: 'sheet.dresses.four', cls: 'two-up' }));

export { noticePart };
