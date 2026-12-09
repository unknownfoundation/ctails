// The specimen's outward link and its card link have independently chosen marks.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { renderLeavingMark, renderOnwardMark } from '../../sheet/marks/marks.mjs';

const renderAwsPageLink = (className = 'a-aws', address = SAMPLES.quote.address) => `<a class="${className}" href="${escapeHtmlValue(address)}" target="_blank" rel="noopener">${renderWord('service.awsPage')}${renderLeavingMark()}</a>`;
const renderCardLink = (record, className = '') => `<a class="a-card${className}" data-editorial="${sampleRef(record, 'name')}" href="${escapeHtmlValue(SAMPLES.card.address)}" target="_blank" rel="noopener">${renderWord('cardlink.card', { name: escapeHtmlValue(record.name) })}${renderOnwardMark()}</a>`;

export { renderAwsPageLink, renderCardLink };
