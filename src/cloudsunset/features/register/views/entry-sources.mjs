// Source chips share the family renderer. Record names in their accessible labels carry their field marks.
import { renderNamedSourceLink } from "../../../../shared/sources/source-links.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord, readRawWord } from "../../../pages/locales.mjs";

const sourceWords = { word: readRawWord, escape: formatHtmlText };
const renderNamedSource = (source) =>
	renderNamedSourceLink({
		source: { ...source, nameRef: source.ref },
		...sourceWords,
	});

const renderLeavingMark = () =>
	` ${renderLabelledWord("common.newTab", { attrs: ' class="visually-hidden copy-spaces"' })}${drawing("leave")}`;

function renderOutwardLink(href, inner) {
	return `<a href="${formatHtmlText(href)}" target="_blank" rel="noopener">${inner}${renderLeavingMark()}</a>`;
}

export { renderNamedSource, renderOutwardLink, renderLeavingMark };
