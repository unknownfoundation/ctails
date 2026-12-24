// An area's overview: its plate, and its groups as things, each a card of its services' rows, each row a link to its
// card's page. The same row template builds the entries of the search part.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { readFirstDefinition } from "../../../engine/area-services.mjs";
import {
	selectGroupDescription,
	readWholeServiceStatus,
} from "../engine/area-services.mjs";
import { ICON_PLATE_PIXELS } from "../consts/icon-sizes.mjs";

export function buildOverview({
	renderField,
	buildDomId,
	renderLabelledWord,
	buildRelativeAddress,
	buildCardPagePath,
	resolveAreaCycle,
	groupCycleById,
	renderServiceIcon,
	renderStatusMark,
}) {
	function renderFormerNames(card, { tag, attrs: attributes }) {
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
	}

	// The overview and search share the row so the same link and former names lead to the card.
	function renderServiceRow({
		card,
		area,
		pagePath,
		options: {
			isSearchResult = false,
			definition = isSearchResult ? readFirstDefinition(card)?.claim : null,
		} = {},
	}) {
		const formerNames = renderFormerNames(card, {
			attrs: ' class="overview-former"',
		});
		const status = readWholeServiceStatus(card);
		const statusMarkup = status ? renderStatusMark(status) : "";
		const definitionMarkup = definition
			? renderField(definition, { attrs: ' class="overview-definition"' })
			: "";
		const content = `${renderServiceIcon(card, ICON_PLATE_PIXELS, pagePath)}<a class="overview-service-link" href="${formatHtmlText(buildRelativeAddress(pagePath, buildCardPagePath(area.id, card.id)))}">${renderField(card.shortName, { attrs: ' class="overview-service-name"' })}${statusMarkup ? ` ${statusMarkup}` : ""}</a>${definitionMarkup}${formerNames}`;
		if (!isSearchResult)
			return `<li class="overview-service-row">${content}</li>`;
		return `<li class="press-control press-row"><div class="overview-service-row press-face">${content}</div></li>`;
	}

	function renderOverview(area, pagePath) {
		const groupsMarkup = area.groups
			.map((group) => {
				const headId = `ov-${buildDomId(group.id)}`;
				const groupLine = selectGroupDescription(group);
				const description = groupLine
					? renderField(groupLine, {
							tag: "p",
							attrs: ' class="group-question"',
						})
					: "";
				return `<section class="overview-group" data-group="${formatHtmlText(group.id)}" data-cycle="${groupCycleById.get(group.id)}" aria-labelledby="${headId}">${renderField(group.name, { tag: "h3", attrs: ` id="${headId}" tabindex="-1"` })}${description}
<ul class="overview-services">${group.services.map((card) => renderServiceRow({ card, area, pagePath })).join("")}</ul></section>`;
			})
			.join("\n");
		const id = buildDomId(area.id);
		return `<section class="overview" id="${id}" aria-labelledby="${id}--name">
<header class="head overview-head"><div class="masthead"><div class="plate" data-cycle="${resolveAreaCycle(area.id)}"><h2 id="${id}--name" data-ink="${formatHtmlText(area.name.text)}" tabindex="-1" data-field="${formatHtmlText(area.name.ref)}">${formatHtmlText(area.name.text)}</h2></div></div></header>
<div class="overview-groups">${groupsMarkup}</div></section>`;
	}

	return { renderOverview, renderFormerNames, renderServiceRow };
}
