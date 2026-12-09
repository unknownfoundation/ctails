// Sample the two notice kinds across the product palettes.
import { renderWord, productWordText } from '../../../build/locales.mjs';
import { listProductsWithPart } from '../../../build/sample-selection.mjs';
import { renderDresses } from '../../sheet/dresses/dresses.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';
import { renderNoticeSpecimen } from '../../../../../shared/views/windows/notice.mjs';

const NOTICE = 'notice';
const specimens = {
  cloudsoup: [['error', 'search.failed'], ['info', 'notice.fixture.soup']],
  cloudballoon: [['error', 'notice.questions']],
  cloudforest: [['info', 'notice.store']],
  cloudsunset: [['error', 'notice.fixture.sunsetError'], ['info', 'notice.fixture.sunsetInfo']],
};

function renderProductNotices(product) {
  return `<div class="notice-specimens">${specimens[product.id].map(([kind, key]) => renderNoticeSpecimen({
    kind, words: key.startsWith('notice.fixture.') ? renderWord(key) : productWordText(product.id, key),
    word: renderWord, label: renderWord('notice.' + kind),
  })).join('')}</div>`;
}

const renderNoticeSection = () => renderSubsection('b-notice', renderWord('notice.heading'), renderWord('notice.lead'), renderDresses(listProductsWithPart(NOTICE), renderProductNotices,
  { swipe: 'sheet.swipe.three', label: 'sheet.dresses.four', cls: 'two-up' }));

export { renderNoticeSection };
