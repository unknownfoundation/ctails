// Show the areas and the service links of the area the reader is browsing.

import { AREA_LINK_CLASS } from "../consts/reference-selectors.mjs";
import {
	SIDE_MASTHEAD_CLASS,
	SEARCH_SLOT_CLASS,
	SIDE_ID,
} from "../../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_SIDE_PIXELS } from "../consts/icon-sizes.mjs";

export const buildSideColumn = ({
	renderField,
	renderLabelledWord,
	buildRelativeAddress,
	renderServiceIcon,
}) => {
	const CURRENT_PAGE = ' aria-current="page"';

	// a link of the side column to a page, marked where it is the page itself
	const renderLinkAttributes = (pagePath, path) =>
		`href="${formatHtmlText(buildRelativeAddress(pagePath, path))}"${path === pagePath ? CURRENT_PAGE : ""}`;

	const renderServiceRows = (services, pagePath) => {
		const rows = services.map(
			({ card, destination }) =>
				`<li class="side-row"><a class="go" ${renderLinkAttributes(pagePath, destination)}>${renderServiceIcon(card, ICON_SIDE_PIXELS, pagePath)}${renderField(card.shortName, { attrs: ' class="name"' })}</a></li>`,
		);
		return rows.length ? `<ul class="side-rows">${rows.join("")}</ul>` : "";
	};

	const renderSideArea = (
		{ area, isCurrentArea, destination, services, cycle },
		pagePath,
	) =>
		`<li class="side-area${isCurrentArea ? " is-current" : ""}" data-area="${formatHtmlText(area.id)}" data-cycle="${cycle}"><a class="${AREA_LINK_CLASS}" ${renderLinkAttributes(pagePath, destination)}><span class="cycle-mark" aria-hidden="true"></span>${renderField(area.name, { attrs: ' class="side-area-name"' })}</a>${renderServiceRows(services, pagePath)}</li>`;
	const renderSideColumn = (pagePath, navigation, masthead) => {
		const areaRows = navigation
			.map((entry) => renderSideArea(entry, pagePath))
			.join("");
		return `<div class="side" id="${SIDE_ID}">
<div class="side-column-inner">
<div class="${SIDE_MASTHEAD_CLASS}">${masthead}<div class="${SEARCH_SLOT_CLASS}"></div></div>
<nav class="list" aria-labelledby="all-heading">${renderLabelledWord("areas.all", { tag: "h2", attrs: ' class="visually-hidden" id="all-heading"' })}<ul class="areas">${areaRows}</ul></nav>
</div></div>`;
	};

	return { renderSideColumn };
};
