// Brief service rows and the empty area reading.
import { renderField, buildDomId } from "../../../pages/field-markup.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderLabelledWord, renderWord } from "../../../pages/locales.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { resolveAreaCycle } from "../../../pages/plate-cycles.mjs";
import {
	buildRelativeAddress,
	buildCardPagePath,
} from "../../../pages/paths.mjs";
import {
	selectFirstDefinition,
	prepareBriefServices,
} from "../../../engine/area-services.mjs";
import { ICON_ROW_PX } from "../../../config/icon-sizes.mjs";
import { renderServiceIcon } from "./service-icon.mjs";
import { renderStatementLine } from "./statement-lines.mjs";

// A brief service keeps its own link and a separate control for its definition.
function renderBriefRow({ id, lead, name, line, cardMarkup, href, isOpen }) {
	const cardId = `${id}--card`;
	const nameId = `${id}--name`;
	const link = `<a class="row-link" id="${nameId}" href="${formatHtmlText(href)}">${name}</a>`;
	const button = `<button class="press-control row-btn" type="button" hidden aria-expanded="${isOpen}" aria-controls="${cardId}" aria-labelledby="${nameId}"><span class="press-face"><span class="plus" aria-hidden="true"></span></span></button>`;
	return `<li class="press-control press-row"><div class="row press-face brief-row${isOpen ? " is-open" : ""}" id="${id}"><div class="row-head">${lead}<div class="row-text"><div class="row-name">${link}</div>${line ? `<span class="row-line">${line}</span>` : ""}</div>${button}</div>
<div class="row-card" id="${cardId}">${cardMarkup}</div></div></li>`;
}

// an area page's head: its plate in its colour, its name
function renderAreaHeading({ plate, cycle }) {
	return `<header class="head ov-head"><div class="masthead"><div class="plate" data-cycle="${cycle}">${plate}</div></div></header>`;
}

const renderAreaName = (area, id) =>
	`<h2 id="${id}--name" tabindex="-1" data-field="${formatHtmlText(area.name.ref)}">${formatHtmlText(area.name.text)}</h2>`;

function renderBriefArea(area, pagePath) {
	const id = buildDomId(area.id);
	const rows = prepareBriefServices(area)
		.map(({ card, isOpen }) => {
			const definition = selectFirstDefinition(card);
			return renderBriefRow({
				id: buildDomId(card.id),
				isOpen,
				lead: renderServiceIcon(card, ICON_ROW_PX, pagePath),
				name: renderField(card.name),
				href: buildRelativeAddress(
					pagePath,
					buildCardPagePath(area.id, card.id),
				),
				line: definition ? renderField(definition.claim) : "",
				cardMarkup: definition
					? renderStatementLine(definition, { at: pagePath, className: "def" })
					: "",
			});
		})
		.join("");
	return `<section class="overview area-view small-area" id="${id}" aria-labelledby="${id}--name">
${renderAreaHeading({ plate: renderAreaName(area, id), cycle: resolveAreaCycle(area.id) })}
<ul class="rows briefs">${rows}</ul></section>`;
}

function renderEmptyArea(area, _pagePath) {
	const id = buildDomId(area.id);
	const sentence = renderLabelledWord("area.noCards", {
		tag: "p",
		fill: { area: renderField(area.name, { attrs: ' class="nc-area"' }) },
		sources: { area: { field: area.name.ref } },
	});
	return `<section class="overview area-view empty-area" id="${id}" aria-labelledby="${id}--name">
${renderAreaHeading({ plate: renderAreaName(area, id), cycle: resolveAreaCycle(area.id) })}
<div class="empty">${drawing("snail", { label: renderWord("search.emptyArt") })}${sentence}</div>
</section>`;
}

export { renderBriefArea, renderEmptyArea };
