// The search: its field with the magnifier and the word inside, the count of what it found, the empty state (an empty
// shelf and a snail with three speed stripes), and the names AWS lists that have no card.
import {
	SEARCH_LOADING_CLASS,
	EMPTY_HEAD_CLASS,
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
import { renderNamedReplacement } from "../../../shared/replacement-markup.mjs";
import { renderEmptyStateArt } from "../../../shared/empty-state.mjs";
import { renderSourceGroup } from "../../../../shared/sources/source-links.mjs";
import { SEARCH_ID } from "../../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

export const buildSearchMarkup = ({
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
	renderDrawing,
	renderStatusMark,
}) => {
	const renderEmptySearchIllustration = () =>
		renderEmptyStateArt(renderDrawing, renderWord);

	const renderReplacement = (replacement) => {
		if (!replacement) return "";
		if (replacement.named)
			return renderNamedReplacement(replacement.named, {
				renderDrawing,
				renderLabelledWord,
				renderField,
			});
		return ` <span class="replacement">${renderLabelledWord("row.noReplacement")}</span>`;
	};

	// An uncovered retirement leads to the register because it has no reference card of its own.
	const renderUncoveredService = (entry) => {
		const {
			id,
			name,
			summary,
			replacement,
			status: serviceStatus,
			source,
		} = entry;
		const sentence = renderLabelledWord("search.noCard", {
			fill: {
				name: renderField(name, { attrs: ' class="no-card-name"' }),
				summary: renderField(summary),
			},
			sources: {
				name: { field: name.ref },
				summary: { field: summary.ref },
			},
		});
		const status = renderStatusMark(serviceStatus);
		const sunset = renderSunsetSource(
			buildRelativeAddress(homePage, sunsetPage, id),
			name,
		);
		const awsPage = source
			? renderNamedSource(source.address, source.label, { name })
			: "";
		return `<li><p class="no-card">${sentence} ${status}${renderReplacement(replacement)}${renderSourceGroup(awsPage + sunset)}</p></li>`;
	};

	const renderSearchField = () =>
		`<div class="field"><span class="search-magnifier">${renderDrawing("magnifier")}</span><input id="${FIND_ID}" type="search" autocomplete="off" spellcheck="false" placeholder="${renderWord("search.label")}"><button class="clear" id="${FIND_CLEAR_ID}" type="button" aria-label="${renderWord("search.clear")}" data-label-aria="search.clear" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
	const renderSearchClose = () =>
		`<button class="close press-control" id="${SEARCH_CLOSE_ID}" type="button"><span class="press-face" data-label="common.close">${renderWord("common.close")}</span></button>`;
	const renderSearchBlock = (
		pagePath,
		area,
	) => `<div class="soup-search" id="${SEARCH_ID}" hidden>
<form class="find" role="search" action="#"><label class="find-label visually-hidden" for="${FIND_ID}" data-label="search.label">${renderWord("search.label")}</label>${renderSearchField()}${renderSearchClose()}</form>
<p class="visually-hidden" id="${SEARCH_STATUS_ID}" role="status" aria-atomic="true"></p>
<div class="drop" id="${DROP_ID}" data-part="${searchPartName}" data-failure="${renderWord("search.failed")}" data-part-state="${SEARCH_IDLE}" data-loader="${formatHtmlText(buildRelativeAddress(pagePath, loaderPath))}" data-area="${formatHtmlText(area.id)}" data-home="${formatHtmlText(buildRelativeAddress(pagePath, homePage))}" data-part-list=""><p class="found" id="${FOUND_ID}" aria-hidden="true" data-words="${renderWord("search.found")}"></p><div class="result-areas" id="${RESULTS_ID}"></div><p role="status" class="${SEARCH_LOADING_CLASS}" hidden>${renderLabelledWord("search.loading")}</p>
<div class="empty" id="${EMPTY_ID}" aria-hidden="true" hidden>${renderEmptySearchIllustration()}<p class="${EMPTY_HEAD_CLASS}" data-label="search.emptyHead">${renderWord("search.emptyHead")}</p><p id="${EMPTY_WORD_ID}" data-words="${renderWord("search.noMatch")}"></p></div>
<ul class="no-cards" id="${NO_CARDS_ID}" hidden></ul></div>
</div>`;

	return {
		renderSearchBlock,
		renderUncoveredService,
	};
};
