// A link to a card in Cloud Soup, at rest, hovered and focused; Cloud Sunset's names its entry's card.
import { renderWord } from '../../../build/locales.mjs';
import { findSampleService, findSampleEntry } from '../../../build/sample-selection.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';
import { renderCardLink } from '../../base/source-link/source-link.mjs';

const SERVICE = 'ebs';
const ENTRY = 'workmail';
const CLASSES = ['', ' is-hover', ' is-focus'];

function renderCardLinks(product, { entries: hasEntries }) {
  const record = hasEntries ? findSampleEntry(ENTRY) : findSampleService(SERVICE);
  const words = [renderWord('state.rest'), renderWord('state.hover'), renderWord('state.focus')];
  return `
    ${renderFigure(renderWord('cardlink.caption'), `<ul class="rows">${CLASSES.map((stateClass, stateIndex) => `<li>${renderCardLink(record, stateClass)} <span class="soft">${words[stateIndex]}</span></li>`).join('')}</ul>`, 'full')}`;
}

export { renderCardLinks };
