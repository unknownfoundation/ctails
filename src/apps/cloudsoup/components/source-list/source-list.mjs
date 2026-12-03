// List every source once, in the order in which the card first uses it.
import { renderSourceAddress, sourcePageAddress } from '../../../../family/components/source-links/source-links.mjs';
import { E, makeDomId } from '../../build/html.mjs';
import { L, word } from '../../build/locales.mjs';
import { pagesInOrder } from '../../build/sources.mjs';
import { detailSection } from '../panel/section.mjs';

function sourceList(addresses, owner, { pricing = null, costId = null } = {}) {
  const pages = pagesInOrder(pricing ? [...addresses, pricing.text] : addresses);
  if (!pages.length) return '';
  const pricingPage = pricing && sourcePageAddress(pricing.text);
  const rows = pages.map(address => {
    const isPricing = pricingPage === sourcePageAddress(address);
    const target = isPricing && costId ? ` id="${E(costId)}" data-kind="cost"` : '';
    return `<li${target}>${renderSourceAddress({ address, full: true, word, escape: E, hrefRef: isPricing ? pricing.ref : null })}</li>`;
  });
  return detailSection({
    id: makeDomId(owner, 'sources'), title: L('source.pages'), heading: 'h2', attrs: ' class="sec source-list"',
    body: `<ol role="list">${rows.join('')}</ol>`,
  });
}

export { sourceList };
