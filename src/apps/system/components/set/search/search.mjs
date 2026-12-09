// A search field, empty, with a word and focused, with what it found and with nothing found (the empty shelf and its
// hurrying snail). Cloud Soup names the field inside it and in a label out of sight; Cloud Sunset in a label above.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { sampleRef } from '../../../build/content.mjs';
import { prepareSearchSpecimen } from '../../../build/search-specimens.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';
import { renderRow } from '../row/row.mjs';

const renderClearButton = () => `<button class="btn btn-quiet clear" type="button"><span>${renderWord('search.clear')}</span></button>`;
const EMPTY_FIELD = 0;    // the four fields of a product: empty, with a word and focused, with results, with none
const WORD_FIELD = 1;
const FOUND_FIELD = 2;
const NONE_FIELD = 3;

// a field: { entries } is Cloud Sunset's, its label above and no word inside
function renderSearchField(id, value, hasEntries, isFocused = false) {
  const label = renderWord('search.label');
  return `<div class="search"><label${hasEntries ? '' : ' class="vh"'} for="${id}">${label}</label><div class="field${isFocused ? ' is-focus' : ''}"><input id="${id}" type="search" value="${escapeHtmlValue(value)}" autocomplete="off"${hasEntries ? '' : ` placeholder="${label}"`}>${value ? renderClearButton() : ''}</div></div>`;
}

function renderSearch(product, { entries: hasEntries }) {
  const { sample: searchSample, count, foundWord, emptyWord } = prepareSearchSpecimen(product, hasEntries);
  const buildFieldId = (fieldNumber) => `q${fieldNumber}-${product.id}`;
  const found = renderWord(foundWord, { n: count }, count);
  const none = renderWord(emptyWord, { word: escapeHtmlValue(searchSample.none) });
  return `${renderFigure(renderWord('search.empty'), renderSearchField(buildFieldId(EMPTY_FIELD), '', hasEntries))}${renderFigure(renderWord('search.focused'), renderSearchField(buildFieldId(WORD_FIELD), searchSample.word, hasEntries, true))}
    ${renderFigure(renderWord('search.results'), `${renderSearchField(buildFieldId(FOUND_FIELD), searchSample.word, hasEntries)}<p class="found" role="status">${found}</p><ul class="rows">${searchSample.found.map((recordKey) => renderRow(hasEntries)(recordKey)).join('')}</ul>`)}
    ${renderFigure(renderWord('search.none'), `${renderSearchField(buildFieldId(NONE_FIELD), searchSample.none, hasEntries)}<div class="empty" role="status">${renderDrawing('snail', { label: renderWord('search.snail') })}<p class="empty-head">${renderWord('search.nothing')}</p><p data-editorial="${sampleRef(searchSample, 'none')}">${none}</p></div>`)}`;
}

export { renderSearch };
