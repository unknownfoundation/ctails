// A link out (to AWS, to the maker, to Cloud Sunset): a new tab, the leaving mark, and the words for a screen reader,
// a space before them in the link's own text so they copy and are read apart.
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderLabelledWord, renderWord } from "../content/locales.mjs";

const leavingIcon = '<span class="out" aria-hidden="true"></span>';

const renderLeavingMark = () =>
	` ${renderLabelledWord("common.newTab", { attrs: ' class="visually-hidden"' })}${leavingIcon}`;

const renderOutwardLink = (linkAddress, inner) =>
	`<a href="${formatHtmlText(linkAddress)}"${NEW_TAB_ATTRIBUTES}>${inner}${renderLeavingMark()}</a>`;

// A link inside a translated sentence keeps its new-tab hint in the accessible name.
const renderNamedOutwardLink = (
	linkAddress,
	key,
	{ labelAttrs: labelAttributes } = {},
) => {
	const label = renderWord("format.external", {
		fill: { name: renderWord(key), newTab: renderWord("common.newTab") },
	});
	return `<a href="${formatHtmlText(linkAddress)}"${NEW_TAB_ATTRIBUTES} aria-label="${label}">${renderLabelledWord(key, { attrs: labelAttributes })} ${leavingIcon}</a>`;
};

export { renderNamedOutwardLink, renderOutwardLink, renderLeavingMark };
