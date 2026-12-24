// Show the areas and the service links of the area the reader is browsing.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_SIDE_PIXELS } from "../consts/icon-sizes.mjs";

export function buildSideColumn({
	renderField,
	renderLabelledWord,
	buildRelativeAddress,
	renderServiceIcon,
}) {
	const CURRENT_PAGE = ' aria-current="page"';

	// a link of the side column to a page, marked where it is the page itself
	const renderLinkAttributes = (pagePath, path) =>
		`href="${formatHtmlText(buildRelativeAddress(pagePath, path))}"${path === pagePath ? CURRENT_PAGE : ""}`;

	function renderServiceRows(services, pagePath) {
		const rows = services.map(
			({ card, destination }) =>
				`<li class="side-row"><a class="go" ${renderLinkAttributes(pagePath, destination)}>${renderServiceIcon(card, ICON_SIDE_PIXELS, pagePath)}${renderField(card.shortName, { attrs: ' class="nm"' })}</a></li>`,
		);
		return rows.length ? `<ul class="side-rows">${rows.join("")}</ul>` : "";
	}

	// the side column of a page ({ at, kind, area, card }), its masthead given
	function renderSideColumn(pagePath, navigation, masthead) {
		const areaRows = navigation
			.map(({ area, isCurrentArea, destination, services, cycle }) => {
				return `<li class="aa${isCurrentArea ? " is-current" : ""}" data-area="${formatHtmlText(area.id)}" data-cycle="${cycle}"><a class="go-aa" ${renderLinkAttributes(pagePath, destination)}><span class="cyc-mark" aria-hidden="true"></span>${renderField(area.name, { attrs: ' class="aa-n"' })}</a>${renderServiceRows(services, pagePath)}</li>`;
			})
			.join("");
		return `<div class="side" id="side">
<div class="side-column-inner">
<div class="side-column-top">${masthead}<div class="search-slot"></div></div>
<nav class="list" aria-labelledby="all-h">${renderLabelledWord("areas.all", { tag: "h2", attrs: ' class="visually-hidden" id="all-h"' })}<ul class="areas">${areaRows}</ul></nav>
</div></div>`;
	}

	return { renderSideColumn };
}
