// A service (AWS's icon on its backing, with its short name), a link to AWS's page, AWS's quoted line, and the link to
// a service's card in Cloud Soup; the part of the base that shows the first three in each dress.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { ICONS } from '../../../build/paths.mjs';
import { sampleRef, PRODUCTS } from '../../../build/content.mjs';
import { findSampleService, listProductsWithPart } from '../../../build/sample-selection.mjs';
import { renderAwsPageLink } from '../source-link/source-link.mjs';
import { renderQuotedLine } from '../quotation/quotation.mjs';
import { renderFigure, renderStates, renderDresses } from '../../sheet/dresses/dresses.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

const QUOTE = 'quote';
const SHOWN = ['ebs', 'efs'];

const renderServiceIcon = (serviceSample) => `<img src="${ICONS}${serviceSample.icon}.svg" alt="" width="32" height="32">`;
// a service as a part draws it: its icon on the backing, its name where it is named
const renderServiceSpecimen = (serviceSample, shouldShowName = true, className = '') => `<span class="svc ${className}"><span class="svc-icon">${renderServiceIcon(serviceSample)}</span>${shouldShowName ? `<span class="svc-name" data-editorial="${sampleRef(serviceSample, 'name')}">${escapeHtmlValue(serviceSample.name)}</span>` : ''}</span>`;
function renderServiceExamples(product) {
  const hasQuoteSpecimen = listProductsWithPart(QUOTE).includes(product);
  return `
  ${renderFigure(renderWord('service.service'), `<div class="st-row">${SHOWN.map((serviceKey) => renderServiceSpecimen(findSampleService(serviceKey))).join('')}</div>`)}
  ${renderFigure(renderWord('service.toAws'), renderStates([[renderWord('state.rest'), renderAwsPageLink()], [renderWord('state.focus'), renderAwsPageLink('a-aws is-focus a-card')]]))}${hasQuoteSpecimen ? `
  ${renderFigure(renderWord('service.quotedLine'), renderQuotedLine())}` : ''}`;
}

const renderServiceSection = () => renderSubsection('b-aws', renderWord('service.heading'), renderWord('service.lead'), renderDresses(PRODUCTS, renderServiceExamples, { swipe: 'sheet.swipe.three', label: 'sheet.dresses.four' }));

export { renderServiceSpecimen, renderServiceSection };
