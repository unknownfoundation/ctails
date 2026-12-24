import {
	PHONE_MASTHEAD_CLASS,
	SIDE_ID,
	TOP_BAR_ID,
	SERVICES_ID,
	SEARCH_OPEN_ID,
	SEARCH_ID,
} from "../../../consts/page-selectors.mjs";

export const renderPhoneHead = ({
	renderWord,
	renderLabelledWord,
	renderDrawing,
}) => `<div class="top-bar" id="${TOP_BAR_ID}" hidden>
<button class="press-control areas-button" id="${SERVICES_ID}" type="button" aria-label="${renderWord("areas.heading")}" data-label-aria="areas.heading" aria-expanded="false" aria-controls="${SIDE_ID}"><span class="press-face">${renderLabelledWord("areas.heading")}</span></button>
<div class="${PHONE_MASTHEAD_CLASS}"></div>
<button class="icon-button press-control" id="${SEARCH_OPEN_ID}" type="button" aria-label="${renderWord("search.label")}" data-label-aria="search.label" aria-expanded="false" aria-controls="${SEARCH_ID}"><span class="press-face">${renderDrawing("magnifier")}</span></button>
</div>`;
