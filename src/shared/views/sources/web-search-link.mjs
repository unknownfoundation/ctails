// Keep the web search a native link with the same name and tab behavior beside its citations.
import { SOURCE_MARK } from './source-links.mjs';
import { buildWebSearch, buildWebSearchName } from './web-search.mjs';

function prepareWebSearchLink(subject, nameSubject, word) {
  const link = buildWebSearch(subject, word);
  if (!link) return null;
  return { ...link, label: buildWebSearchName(link.type, nameSubject, word), visible: word('search.webSearch.label') };
}

function renderPreparedWebSearch({ type, href, label, visible }, { escape, mark, nameRef }) {
  const nameField = nameRef ? ` data-field-aria="${escape(nameRef)}"` : '';
  return `<a class="${mark ? 'web-search-mark' : 'source-link'}" data-web-search="${type}" href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(label)}"${nameField}><span data-label="search.webSearch.label">${escape(visible)}</span>${SOURCE_MARK}</a>`;
}

export function renderWebSearch({ subject, word, escape, mark = false, nameRef, nameSubject = subject }) {
  const link = prepareWebSearchLink(subject, nameSubject, word);
  return link ? renderPreparedWebSearch(link, { escape, mark, nameRef }) : '';
}
