// Source chips share the family renderer. Record names in their accessible labels carry their field marks.
import { renderNamedSourceLink } from "../../../../shared/views/sources/source-links.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { E } from "../../../../shared/lib/escape.mjs";
import { renderLabelledWord, readRawWord } from "../../../pages/locales.mjs";

const sourceWords = { word: readRawWord, escape: E };
const renderNamedSource = (source) =>
	renderNamedSourceLink({
		source: { ...source, nameRef: source.ref },
		...sourceWords,
	});

const renderLeavingMark = () =>
	` ${renderLabelledWord("common.newTab", { attrs: ' class="vh copy-spaces"' })}${drawing("leave")}`;

function renderOutwardLink(href, inner) {
	return `<a href="${E(href)}" target="_blank" rel="noopener">${inner}${renderLeavingMark()}</a>`;
}

export { renderNamedSource, renderOutwardLink, renderLeavingMark };
