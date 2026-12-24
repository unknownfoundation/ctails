// The search: its field with the magnifier and the word inside, the count of what it found, the empty state (an empty
// shelf and a snail with three speed stripes), and the names AWS lists that have no card.
import {
	FIND_ID,
	DROP_ID,
	FIND_CLEAR_ID,
	EMPTY_ID,
	EMPTY_WORD_ID,
	FOUND_ID,
	NO_CARDS_ID,
	RESULTS_ID,
	SEARCH_STATUS_ID,
	SEARCH_CLOSE_ID,
	SEARCH_IDLE,
} from "../consts/search-hooks.mjs";
import { SEARCH_ID } from "../../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

import { buildUncoveredService } from "../engine/uncovered-service.mjs";

export function buildSearchMarkup({
	loaderPath,
	searchPartName,
	renderField,
	renderLabelledWord,
	renderWord,
	renderNamedSource,
	renderSunsetSource,
	homePage,
	sunsetPage,
	buildRelativeAddress,
	drawing,
	renderStatusMark,
}) {
	const renderEmptySearchIllustration = () =>
		drawing("snail", { label: renderWord("search.emptyArt") });

	function renderReplacement(replacement) {
		if (!replacement) return "";
		if (replacement.named)
			return ` <span class="replacement">${drawing("arrow-to-replacement")}<span>${renderLabelledWord("row.moveTo", { attrs: ' class="visually-hidden"' })} ${renderField(replacement.named)}</span></span>`;
		return ` <span class="replacement">${renderLabelledWord("row.noReplacement")}</span>`;
	}

	// An uncovered retirement leads to the register because it has no reference card of its own.
	function renderUncoveredService(entry) {
		const {
			name,
			summary,
			replacement,
			status: serviceStatus,
			source,
		} = buildUncoveredService(entry);
		const sentence = renderLabelledWord("search.noCard", {
			fill: {
				name: renderField(name, { attrs: ' class="no-card-name"' }),
				summary: renderField(summary),
			},
			sources: { name: { field: name.ref }, summary: { field: summary.ref } },
		});
		const status = renderStatusMark(serviceStatus);
		const sunset = renderSunsetSource(
			buildRelativeAddress(homePage, sunsetPage, entry.id),
			name,
		);
		const awsPage = source
			? renderNamedSource(source.address, source.label, { name })
			: "";
		return `<li><p class="no-card">${sentence} ${status}${renderReplacement(replacement)}<span class="source-links">${awsPage}${sunset}</span></p></li>`;
	}

	const renderSearchBlock = (
		pagePath,
		area,
	) => `<div class="soup-search" id="${SEARCH_ID}" hidden>
<form class="find" role="search" action="#"><label class="find-label visually-hidden" for="${FIND_ID}" data-label="search.label">${renderWord("search.label")}</label><div class="field"><span class="search-magnifier">${drawing("magnifier")}</span><input id="${FIND_ID}" type="search" autocomplete="off" spellcheck="false" placeholder="${renderWord("search.label")}"><button class="clear" id="${FIND_CLEAR_ID}" type="button" aria-label="${renderWord("search.clear")}" data-label-aria="search.clear" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button class="close press-control" id="${SEARCH_CLOSE_ID}" type="button"><span class="press-face" data-label="common.close">${renderWord("common.close")}</span></button></form>
<p class="visually-hidden" id="${SEARCH_STATUS_ID}" role="status" aria-atomic="true"></p>
<div class="drop" id="${DROP_ID}" data-part="${searchPartName}" data-failure="${renderWord("search.failed")}" data-part-state="${SEARCH_IDLE}" data-loader="${formatHtmlText(buildRelativeAddress(pagePath, loaderPath))}" data-area="${formatHtmlText(area?.id ?? "")}" data-home="${formatHtmlText(buildRelativeAddress(pagePath, homePage))}" data-part-list=""><p class="found" id="${FOUND_ID}" aria-hidden="true" data-words="${renderWord("search.found")}"></p><div class="result-areas" id="${RESULTS_ID}"></div><p role="status" class="search-loading" hidden>${renderLabelledWord("search.loading")}</p>
<div class="empty" id="${EMPTY_ID}" aria-hidden="true" hidden>${renderEmptySearchIllustration()}<p class="empty-head" data-label="search.emptyHead">${renderWord("search.emptyHead")}</p><p id="${EMPTY_WORD_ID}" data-words="${renderWord("search.noMatch")}"></p></div>
<ul class="no-cards" id="${NO_CARDS_ID}" hidden></ul></div>
</div>`;

	return { renderSearchBlock, renderUncoveredService };
}
