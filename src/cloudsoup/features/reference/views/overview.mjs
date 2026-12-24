// An area's overview: its plate, and its groups as things, each a card of its services' rows, each row a link to its
// card's page. The same row template builds the entries of the search part.
import { renderField, buildDomId } from "../../../pages/field-markup.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord } from "../../../pages/locales.mjs";
import {
	buildRelativeAddress,
	buildCardPagePath,
} from "../../../pages/paths.mjs";
import {
	resolveAreaCycle,
	groupCycleById,
} from "../../../pages/plate-cycles.mjs";
import {
	selectFirstDefinition,
	selectGroupDescription,
	wholeServiceStatus,
} from "../../../engine/area-services.mjs";
import { ICON_ROW_PX } from "../../../config/icon-sizes.mjs";
import { renderServiceIcon, renderServiceStatus } from "./service-icon.mjs";

function renderFormerNames(card, { tag, attrs }) {
	return card.formerNames
		.map((former) =>
			renderLabelledWord("overview.formerly", {
				tag,
				attrs,
				fill: { name: renderField(former) },
				sources: { name: { field: former.ref } },
			}),
		)
		.join("");
}

// The overview and search share the row so the same link and former names lead to the card.
function renderServiceRow(
	card,
	area,
	pagePath,
	{
		isSearchResult = false,
		definition = isSearchResult ? selectFirstDefinition(card)?.claim : null,
	} = {},
) {
	const formerNames = renderFormerNames(card, { attrs: ' class="ov-former"' });
	const statusMarkup = renderServiceStatus(card, wholeServiceStatus(card));
	const definitionMarkup = definition
		? renderField(definition, { attrs: ' class="ov-def"' })
		: "";
	const content = `${renderServiceIcon(card, ICON_ROW_PX, pagePath)}<a class="ov-name" href="${formatHtmlText(buildRelativeAddress(pagePath, buildCardPagePath(area.id, card.id)))}">${renderField(card.shortName, { attrs: ' class="ov-nm"' })}${statusMarkup ? " " + statusMarkup : ""}</a>${definitionMarkup}${formerNames}`;
	if (!isSearchResult) return `<li class="ov-svc">${content}</li>`;
	return `<li class="press-control press-row"><div class="ov-svc press-face">${content}</div></li>`;
}

function renderOverview(area, pagePath) {
	const groupsMarkup = area.groups
		.map((group) => {
			const headId = `ov-${buildDomId(group.id)}`;
			const groupLine = selectGroupDescription(group);
			const description = groupLine
				? renderField(groupLine, { tag: "p", attrs: ' class="group-question"' })
				: "";
			return `<section class="ov-grp" data-group="${formatHtmlText(group.id)}" data-cycle="${groupCycleById.get(group.id)}" aria-labelledby="${headId}">${renderField(group.name, { tag: "h3", attrs: ` id="${headId}" tabindex="-1"` })}${description}
<ul class="overview-services">${group.services.map((card) => renderServiceRow(card, area, pagePath)).join("")}</ul></section>`;
		})
		.join("\n");
	const id = buildDomId(area.id);
	return `<section class="overview" id="${id}" aria-labelledby="${id}--name">
<header class="head ov-head"><div class="masthead"><div class="plate" data-cycle="${resolveAreaCycle(area.id)}"><h2 id="${id}--name" data-ink="${formatHtmlText(area.name.text)}" tabindex="-1" data-field="${formatHtmlText(area.name.ref)}">${formatHtmlText(area.name.text)}</h2></div></div></header>
<div class="ov-groups">${groupsMarkup}</div></section>`;
}

export { renderOverview, renderFormerNames, renderServiceRow };
