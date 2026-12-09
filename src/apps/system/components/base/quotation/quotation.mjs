// The quotation retains its source page beside the attribution.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { renderAwsPageLink } from '../source-link/source-link.mjs';

const renderQuotedLine = () => `<blockquote class="quote" cite="${escapeHtmlValue(SAMPLES.quote.address)}"><p data-editorial="samples.json#quote.text">${renderWord('service.quoted', { text: escapeHtmlValue(SAMPLES.quote.text) })}</p><footer><span class="who">${renderWord('service.awsText')}</span>${renderAwsPageLink()}</footer></blockquote>`;

export { renderQuotedLine };
