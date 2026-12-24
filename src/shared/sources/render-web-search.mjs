// Keep the web search a native link with the same name and tab behavior beside its citations.
import { SOURCE_MARK } from "./source-links.mjs";
import { NEW_TAB_ATTRIBUTES } from "../markup/link-target.mjs";
import { WEB_SEARCH_LABEL } from "./web-search-config.mjs";

const renderPreparedWebSearch = (
	{ type, href: linkAddress, label, visible },
	{ escape: formatHtmlText, mark, nameRef: nameReference },
) => {
	const nameField = nameReference
		? ` data-field-aria="${formatHtmlText(nameReference)}"`
		: "";

	return `<a class="${mark ? "web-search-mark" : "source-link"}" data-web-search="${type}" href="${formatHtmlText(linkAddress)}"${NEW_TAB_ATTRIBUTES} aria-label="${formatHtmlText(label)}"${nameField}><span data-label="${WEB_SEARCH_LABEL}">${formatHtmlText(visible)}</span>${SOURCE_MARK}</a>`;
};

export const renderWebSearch = ({
	link,
	escape: formatHtmlText,
	mark = false,
	nameRef: nameReference,
}) => {
	return link
		? renderPreparedWebSearch(link, {
				escape: formatHtmlText,
				mark,
				nameRef: nameReference,
			})
		: "";
};
