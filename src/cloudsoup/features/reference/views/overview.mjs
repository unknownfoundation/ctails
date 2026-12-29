// An area's overview: its plate, and its groups as things, each a card of its services' rows, each row a link to its
// card's page.

import { renderAreaHeading } from "./area-heading.mjs";
import {
	GROUP_SQUARE_CLASS,
	OVERVIEW_SERVICE_ROW_CLASS,
} from "../consts/reference-selectors.mjs";
import { OVERVIEW_SERVICE_LINK_CLASS } from "../../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_PLATE_PIXELS } from "../consts/icon-sizes.mjs";

export const buildOverview = ({
	renderField,
	buildDomId,
	renderLabelledWord,
	buildRelativeAddress,
	buildCardPagePath,
	resolveAreaCycle,
	groupCycleById,
	renderServiceIcon,
	renderStatusMark,
}) => {
	const renderFormerNames = (card, { tag, attrs: attributes }) => {
		return card.formerNames
			.map((former) =>
				renderLabelledWord("overview.formerly", {
					tag,
					attrs: attributes,
					fill: { name: renderField(former) },
					sources: { name: { field: former.ref } },
				}),
			)
			.join("");
	};

	// The overview and search share the row so the same link and former names lead to the card.
	const renderServiceRow = ({
		card,
		status,
		area,
		pagePath,
		options: { isSearchResult = false, definition = null } = {},
	}) => {
		const formerNames = renderFormerNames(card, {
			attrs: ' class="overview-former"',
		});
		const statusMarkup = renderStatusMark(status);
		const definitionMarkup = definition
			? renderField(definition, { attrs: ' class="overview-definition"' })
			: "";
		const content = `${renderServiceIcon(card, ICON_PLATE_PIXELS, pagePath)}<a class="${OVERVIEW_SERVICE_LINK_CLASS}" href="${formatHtmlText(buildRelativeAddress(pagePath, buildCardPagePath(area.id, card.id)))}">${renderField(card.shortName, { attrs: ' class="overview-service-name"' })}${statusMarkup ? ` ${statusMarkup}` : ""}</a>${definitionMarkup}${formerNames}`;
		if (!isSearchResult)
			return `<li class="${OVERVIEW_SERVICE_ROW_CLASS}">${content}</li>`;
		return `<li class="press-control press-row"><div class="${OVERVIEW_SERVICE_ROW_CLASS} press-face">${content}</div></li>`;
	};

	const renderServiceGroup = (
		{ group, description: groupLine, services },
		area,
		pagePath,
	) => {
		const headId = `ov-${buildDomId(group.id)}`;
		const description = groupLine
			? renderField(groupLine, {
					tag: "p",
					attrs: ' class="group-question"',
				})
			: "";
		return `<section class="${GROUP_SQUARE_CLASS}" data-group="${formatHtmlText(group.id)}" data-cycle="${groupCycleById.get(group.id)}" aria-labelledby="${headId}">${renderField(group.name, { tag: "h3", attrs: ` id="${headId}" tabindex="-1"` })}${description}
<ul class="overview-services">${services.map(({ card, status }) => renderServiceRow({ card, status, area, pagePath })).join("")}</ul></section>`;
	};
	const renderOverview = (area, pagePath, groups) => {
		const groupsMarkup = groups
			.map((group) => renderServiceGroup(group, area, pagePath))
			.join("\n");
		const id = buildDomId(area.id);
		return `<section class="overview" id="${id}" aria-labelledby="${id}--name">
${renderAreaHeading(area, { id, cycle: resolveAreaCycle(area.id), hasInk: true })}
<div class="overview-groups">${groupsMarkup}</div></section>`;
	};

	return { renderOverview, renderFormerNames, renderServiceRow };
};
