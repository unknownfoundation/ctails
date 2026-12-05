// Keep the web search a native link with the same name and tab behavior beside its citations.
import { SOURCE_MARK } from './source-links.mjs';
import { buildWebSearch, webSearchName } from './web-search.mjs';

export function renderWebSearch({ subject, word, escape, mark = false, nameRef, nameSubject = subject }) {
  const link = buildWebSearch(subject, word);
  if (!link) return '';
  const label = webSearchName(link.type, nameSubject, word);
  const visible = word('search.webSearch.label');
  const nameField = nameRef ? ` data-field-aria="${escape(nameRef)}"` : '';
  return `<a class="${mark ? 'web-search-mark' : 'source-link'}" data-web-search="${link.type}" href="${escape(link.href)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(label)}"${nameField}><span data-label="search.webSearch.label">${escape(visible)}</span>${SOURCE_MARK}</a>`;
}
