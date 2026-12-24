// The search: its field with the magnifier and the word inside, the count of what it found, the empty state (an empty
// shelf and a snail with three speed stripes), and the names AWS lists that have no card.
import { renderField } from "../../../pages/field-markup.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord, renderWord } from "../../../pages/locales.mjs";
import {
	renderNamedSource,
	renderSunsetSource,
} from "../../../pages/sources.mjs";
import {
	HOME_PAGE,
	SUNSET_PAGE,
	buildRelativeAddress,
} from "../../../pages/paths.mjs";
import { drawing } from "../../../pages/drawings.mjs";

import { prepareUncoveredService } from "../../../engine/uncovered-service.mjs";
import { renderStatusMark } from "../../reference/views/service-icon.mjs";

const renderEmptySearchIllustration = () =>
	drawing("snail", { label: renderWord("search.emptyArt") });

function renderReplacement(replacement) {
	if (!replacement) return "";
	if (replacement.named)
		return ` <span class="repl">${drawing("arrow-to-replacement")}<span>${renderLabelledWord("row.moveTo", { attrs: ' class="visually-hidden"' })} ${renderField(replacement.named)}</span></span>`;
	return ` <span class="repl">${renderLabelledWord("row.noReplacement")}</span>`;
}

// An uncovered retirement leads to the register because it has no reference card of its own.
function renderUncoveredService(entry) {
	const {
		name,
		summary,
		replacement,
		status: serviceStatus,
		source,
	} = prepareUncoveredService(entry);
	const sentence = renderLabelledWord("search.noCard", {
		fill: {
			name: renderField(name, { attrs: ' class="nc-name"' }),
			summary: renderField(summary),
		},
		sources: { name: { field: name.ref }, summary: { field: summary.ref } },
	});
	const status = renderStatusMark(serviceStatus);
	const sunset = renderSunsetSource(
		buildRelativeAddress(HOME_PAGE, SUNSET_PAGE, entry.id),
		name,
	);
	const awsPage = source
		? renderNamedSource(source.address, source.label, { name })
		: "";
	return `<li><p class="nocard">${sentence} ${status}${renderReplacement(replacement)}<span class="source-links">${awsPage}${sunset}</span></p></li>`;
}

const renderSearchBlock = (
	pagePath,
	area,
) => `<div class="soup-search" id="search" hidden>
<form class="find" role="search" action="#"><label class="find-l visually-hidden" for="find" data-label="search.label">${renderWord("search.label")}</label><div class="field"><span class="search-magnifier">${drawing("magnifier")}</span><input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="${renderWord("search.label")}"><button class="clear" id="find-clear" type="button" aria-label="${renderWord("search.clear")}" data-label-aria="search.clear" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button class="close press-control" id="search-close" type="button"><span class="press-face" data-label="common.close">${renderWord("common.close")}</span></button></form>
<p class="visually-hidden" id="search-status" role="status" aria-atomic="true"></p>
<div class="drop" id="drop" data-part="search-index" data-failure="${renderWord("search.failed")}" data-part-state="idle" data-loader="${formatHtmlText(buildRelativeAddress(pagePath, "shared/features/loader.js"))}" data-area="${formatHtmlText(area?.id ?? "")}" data-home="${formatHtmlText(buildRelativeAddress(pagePath, HOME_PAGE))}" data-part-list=""><p class="found" id="found" aria-hidden="true" data-words="${renderWord("search.found")}"></p><div class="result-areas" id="results"></div><p role="status" class="search-loading" hidden>${renderLabelledWord("search.loading")}</p>
<div class="empty" id="empty" aria-hidden="true" hidden>${renderEmptySearchIllustration()}<p class="empty-head" data-label="search.emptyHead">${renderWord("search.emptyHead")}</p><p id="empty-word" data-words="${renderWord("search.noMatch")}"></p></div>
<ul class="no-cards" id="no-cards" hidden></ul></div>
</div>`;

export { renderSearchBlock, renderUncoveredService };
