// Keep the web search a native link with the same name and tab behavior beside its citations.
import { SOURCE_MARK } from "./source-links.mjs";
import { buildWebSearch, buildWebSearchName } from "./web-search.mjs";

function prepareWebSearchLink(subject, nameSubject, word) {
	const link = buildWebSearch(subject, word);
	if (!link) return null;
	return {
		...link,
		label: buildWebSearchName(link.type, nameSubject, word),
		visible: word("search.webSearch.label"),
	};
}

function renderPreparedWebSearch(
	{ type, href, label, visible },
	{ escape: escapeHtml, mark, nameRef },
) {
	const nameField = nameRef ? ` data-field-aria="${escapeHtml(nameRef)}"` : "";
	return `<a class="${mark ? "web-search-mark" : "source-link"}" data-web-search="${type}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}"${nameField}><span data-label="search.webSearch.label">${escapeHtml(visible)}</span>${SOURCE_MARK}</a>`;
}

export function renderWebSearch({
	subject,
	word,
	escape: escapeHtml,
	mark = false,
	nameRef,
	nameSubject = subject,
}) {
	const link = prepareWebSearchLink(subject, nameSubject, word);
	return link
		? renderPreparedWebSearch(link, { escape: escapeHtml, mark, nameRef })
		: "";
}
