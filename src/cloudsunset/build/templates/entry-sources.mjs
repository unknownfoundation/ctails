// Source chips share the family renderer. Record names in their accessible labels carry their field marks.

import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import { readRawWord, renderLabelledWord } from "../content/locales.mjs";

const sourceWords = { word: readRawWord, escape: formatHtmlText };

const renderNamedSource = (source) =>
	renderNamedSourceLink({
		address: source.address,
		source: { ...source, nameRef: source.ref },
		...sourceWords,
	});

const renderLeavingMark = () =>
	` ${renderLabelledWord("common.newTab", { attrs: ' class="visually-hidden copy-spaces"' })}${renderDrawing("leave")}`;

const renderOutwardLink = (linkAddress, inner) => {
	return `<a href="${formatHtmlText(linkAddress)}"${NEW_TAB_ATTRIBUTES}>${inner}${renderLeavingMark()}</a>`;
};

export { renderLeavingMark, renderNamedSource, renderOutwardLink };
