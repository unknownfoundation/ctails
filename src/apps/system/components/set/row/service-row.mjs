// The service name is the Soup row's button.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { ICONS } from '../../../build/paths.mjs';
import { sampleRef } from '../../../build/content.mjs';
import { findSampleService } from '../../../build/sample-selection.mjs';
import { renderSign } from '../../sheet/marks/marks.mjs';
import { renderCardLink } from '../../base/source-link/source-link.mjs';

const USES_KIND = 'when';

// a service's card: its uses where it has them, its line where it has none
function renderServiceCard(serviceSample) {
  if (!serviceSample.uses) return `<div class="row-card"><p data-editorial="${sampleRef(serviceSample, 'line')}">${escapeHtmlValue(serviceSample.line)}</p></div>`;
  return `<div class="row-card"><p><span class="svc">${renderSign(USES_KIND)}${renderWord('row.uses')}</span></p><ul>${serviceSample.uses.map((useText, index) => `<li data-editorial="${sampleRef(serviceSample, `uses[${index}]`)}">${escapeHtmlValue(useText)}</li>`).join('')}</ul><p>${renderCardLink(serviceSample)}</p></div>`;
}
function renderServiceRow(recordKey, { open: isOpen = false, row = '', head = '' } = {}) {
  const serviceSample = findSampleService(recordKey);
  return `<li><div class="row${isOpen ? ' is-open' : ''}${row}"><div class="row-head${head}"><span class="svc small"><span class="svc-icon"><img src="${ICONS}${serviceSample.icon}.svg" alt="" width="32" height="32"></span></span><span class="row-text"><span class="row-name"><button class="row-btn" type="button" aria-expanded="${isOpen}" data-editorial="${sampleRef(serviceSample, 'name')}">${escapeHtmlValue(serviceSample.name)}</button></span><span class="row-line" data-editorial="${sampleRef(serviceSample, 'line')}">${escapeHtmlValue(serviceSample.line)}</span></span><span class="plus" aria-hidden="true"></span></div>${renderServiceCard(serviceSample)}</div></li>`;
}

export { renderServiceRow };
