// The entry's knob is the Sunset row's button.
import { escapeHtmlValue, formatDayMonthYear, renderTimeElement } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { sampleRef } from '../../../build/content.mjs';
import { findSampleEntry } from '../../../build/sample-selection.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';
import { renderAwsPageLink, renderCardLink } from '../../base/source-link/source-link.mjs';

// an entry's card: what it was, its dates and the links where it has them, where to move
function renderEntryCard(entrySample) {
  const move = `<p data-editorial="${sampleRef(entrySample, 'move')}"><b>${renderWord('row.moveTo')}</b> ${escapeHtmlValue(entrySample.move)}</p>`;
  if (!entrySample.line) return `<div class="card">${move}</div>`;
  const dates = renderWord('row.dates', { announced: formatDayMonthYear(entrySample.announced), noNewCustomers: formatDayMonthYear(entrySample.noNewCustomers), ends: formatDayMonthYear(entrySample.ends) });
  return `<div class="card"><p data-editorial="${sampleRef(entrySample, 'line')}">${escapeHtmlValue(entrySample.line)}</p><p class="soft">${dates}</p>${move}<p class="back">${renderAwsPageLink('a-aws', entrySample.address)}${renderCardLink(entrySample)}</p></div>`;
}
function renderEntryRow(recordKey, { open: isOpen = false, head = '' } = {}) {
  const entrySample = findSampleEntry(recordKey);
  const meta = renderWord('row.ends', { date: renderTimeElement(entrySample.ends), left: `<b>${renderWord('row.left', { n: entrySample.left }, entrySample.left)}</b>`, move: escapeHtmlValue(entrySample.move) });
  return `<li><div class="row${isOpen ? ' is-open' : ''}"><div class="row-head${head}"><span class="row-icon svc-icon letter-tile" data-editorial="${sampleRef(entrySample, 'letter')}" aria-hidden="true">${renderDrawing('letter-tile', { letter: entrySample.letter })}</span><span class="row-main"><span class="row-name" data-editorial="${sampleRef(entrySample, 'name')}">${escapeHtmlValue(entrySample.name)}</span><span class="row-meta" data-editorial="${sampleRef(entrySample, 'move')}">${meta}</span></span><button type="button" class="row-knob" aria-expanded="${isOpen}" data-editorial-aria="${sampleRef(entrySample, 'name')}" aria-label="${escapeHtmlValue(entrySample.name)}"></button></div>${renderEntryCard(entrySample)}</div></li>`;
}

export { renderEntryRow };
