// Keep the web search a native link with the same name and tab behavior beside its citations.
import { SOURCE_MARK } from "./source-links.mjs";
import { buildWebSearchLink } from "./web-search.mjs";

const renderPreparedWebSearch = (
	{ type, href: linkAddress, label, visible },
	{ escape: formatHtmlText, mark, nameRef: nameReference },
) => {
	const nameField = nameReference
		? ` data-field-aria="${formatHtmlText(nameReference)}"`
		: "";

	return `<a class="${mark ? "web-search-mark" : "source-link"}" data-web-search="${type}" href="${formatHtmlText(linkAddress)}" target="_blank" rel="noopener noreferrer" aria-label="${formatHtmlText(label)}"${nameField}><span data-label="search.webSearch.label">${formatHtmlText(visible)}</span>${SOURCE_MARK}</a>`;
};

export const renderWebSearch = ({
	subject,
	word,
	escape: formatHtmlText,
	mark = false,
	nameRef: nameReference,
	nameSubject = subject,
}) => {
	const link = buildWebSearchLink(subject, nameSubject, word);

	return link
		? renderPreparedWebSearch(link, {
				escape: formatHtmlText,
				mark,
				nameRef: nameReference,
			})
		: "";
};
