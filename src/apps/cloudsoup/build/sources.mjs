// Keep the exported evidence addresses and the words that name them with the family renderer.
import { renderNamedSourceLink, renderSectionSources, sourcePageAddress } from '../../../family/components/source-links/source-links.mjs';
import { E } from './html.mjs';
import { word } from './locales.mjs';

const SUNSET_LABEL = 'source.cloudSunset';
const SUNSET_WORDS = Object.freeze({ cloud: { label: 'masthead.cloud' }, sunset: { label: 'bar.products.cloudsunset' } });

export function evidenceAddresses(evidence) {
  return evidence.flatMap(source => [source.href, ...evidenceAddresses(source.additionalQuotes ?? [])]);
}

export function statementAddresses(statements) {
  return evidenceAddresses(statements.flatMap(statement => statement.quotes));
}

function rowAddresses(row) {
  return evidenceAddresses(row.cells.flatMap(cell => cell?.quote ? [cell.quote] : []));
}

export function comparisonAddresses(table) {
  return table.rows.flatMap(rowAddresses);
}

// The address of the page most of the facts stand on; a fragment names a place in a page, not another page. A tie
// goes to the page that comes first in the data, and the address given is the first one recorded for that page.
export function mainAddress(addresses) {
  const counts = new Map();
  for (const address of addresses) counts.set(sourcePageAddress(address), (counts.get(sourcePageAddress(address)) ?? 0) + 1);
  let main = null;
  for (const [page, count] of counts) if (main === null || count > counts.get(main)) main = page;
  return main === null ? null : addresses.find(address => sourcePageAddress(address) === main);
}

// The pages the addresses stand on, each once and in the order the first of its addresses comes; the address given for
// a page is the first one recorded for it.
export function pagesInOrder(addresses) {
  const pages = new Map();
  for (const address of addresses) if (!pages.has(sourcePageAddress(address))) pages.set(sourcePageAddress(address), address);
  return [...pages.values()];
}

export function termSource(addresses, title) {
  const address = mainAddress(addresses);
  if (!address) return '';
  const name = word('citation.single').replace('{topic}', () => title.text);
  const markup = renderSectionSources({ pages: [{ address, name, nameRef: title.ref }], word, escape: E });
  return markNameField(markup, title.ref);
}

export function namedSource(address, label, { name = word(label), hrefRef } = {}) {
  const text = typeof name === 'string' ? name : name.text;
  const ref = typeof name === 'string' ? null : name.ref;
  const link = renderNamedSourceLink({ source: { address, label, name: text, nameRef: ref }, word, escape: E });
  const marked = markNameField(link, ref);
  return hrefRef ? marked.replace('<a ', `<a data-href-field="${E(hrefRef)}" `) : marked;
}

// A link to `address` named by a thing of the data, `name` ({ text, ref }): its words are that field, and its accessible
// name is the same field.
export function sourceNamedByField(address, name) {
  const link = renderNamedSourceLink({ source: { address, name: name.text, ref: name.ref }, word, escape: E });
  return markNameField(link, name.ref);
}

export function sunsetSource(address, service) {
  const label = word(SUNSET_LABEL).replace(/\{(\w+)\}/g, (_, slot) => {
    if (!Object.hasOwn(SUNSET_WORDS, slot)) throw new Error(`Unknown word slot ${SUNSET_LABEL}.${slot}`);
    return word(SUNSET_WORDS[slot].label);
  });
  const source = { address, label: SUNSET_LABEL, name: service.text, nameRef: service.ref };
  const markup = renderNamedSourceLink({ source, word: key => key === SUNSET_LABEL ? label : word(key), escape: E });
  const fill = E(JSON.stringify(SUNSET_WORDS));
  return markNameField(markup, service.ref).replace(`data-label="${SUNSET_LABEL}"`, `data-label="${SUNSET_LABEL}" data-label-fill="${fill}"`);
}

// The source component owns the link. The app identifies the field supplying its accessible name.
function markNameField(markup, ref) {
  return ref && !markup.includes(' data-field-aria="') ? markup.replaceAll('<a class=', `<a data-field-aria="${E(ref)}" class=`) : markup;
}

export function systemAddresses(system, ids) {
  return ids.map(id => {
    const quote = system.quotes.find(candidate => candidate.id === id);
    if (!quote) throw new Error(`System ${system.id} names unknown evidence ${id}`);
    return quote.href;
  });
}
