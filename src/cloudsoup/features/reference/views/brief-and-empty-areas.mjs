// Brief service rows and the empty area reading.
import { renderAreaHeading } from "./area-heading.mjs";
import { ROW_BUTTON_CLASS, ROW_OPEN } from "../consts/reference-selectors.mjs";
import { renderEmptyStateArt } from "../../../shared/empty-state.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_PLATE_PIXELS } from "../consts/icon-sizes.mjs";

const renderBriefRow = ({
	id,
	lead,
	name,
	line,
	cardMarkup,
	href: linkAddress,
	isOpen,
}) => {
	const cardId = `${id}--card`;
	const nameId = `${id}--name`;
	const link = `<a class="row-link" id="${nameId}" href="${formatHtmlText(linkAddress)}">${name}</a>`;
	const button = `<button class="press-control ${ROW_BUTTON_CLASS}" type="button" hidden aria-expanded="${isOpen}" aria-controls="${cardId}" aria-labelledby="${nameId}"><span class="press-face"><span class="plus" aria-hidden="true"></span></span></button>`;
	return `<li class="press-control press-row"><div class="row press-face brief-row${isOpen ? ` ${ROW_OPEN}` : ""}" id="${id}"><div class="row-head">${lead}<div class="row-text"><div class="row-name">${link}</div>${line ? `<span class="row-line">${line}</span>` : ""}</div>${button}</div>
<div class="row-card" id="${cardId}">${cardMarkup}</div></div></li>`;
};

// A brief service keeps its own link and a separate control for its definition.

export const buildBriefAndEmptyAreas = ({
	renderField,
	buildDomId,
	renderLabelledWord,
	renderWord,
	renderDrawing,
	resolveAreaCycle,
	buildRelativeAddress,
	buildCardPagePath,
	renderServiceIcon,
	renderStatementLine,
}) => {
	const renderBriefArea = (area, pagePath, services) => {
		const id = buildDomId(area.id);
		const rows = services
			.map(({ card, isOpen, definition }) => {
				return renderBriefRow({
					id: buildDomId(card.id),
					isOpen,
					lead: renderServiceIcon(card, ICON_PLATE_PIXELS, pagePath),
					name: renderField(card.name),
					href: buildRelativeAddress(
						pagePath,
						buildCardPagePath(area.id, card.id),
					),
					line: definition ? renderField(definition.claim) : "",
					cardMarkup: definition
						? renderStatementLine(definition, {
								at: pagePath,
								className: "definition",
							})
						: "",
				});
			})
			.join("");
		return `<section class="overview area-view small-area" id="${id}" aria-labelledby="${id}--name">
${renderAreaHeading(area, { id, cycle: resolveAreaCycle(area.id), hasInk: false })}
<ul class="rows briefs">${rows}</ul></section>`;
	};

	const renderEmptyArea = (area) => {
		const id = buildDomId(area.id);
		const sentence = renderLabelledWord("area.noCards", {
			tag: "p",
			fill: { area: renderField(area.name, { attrs: ' class="nc-area"' }) },
			sources: { area: { field: area.name.ref } },
		});
		return `<section class="overview area-view empty-area" id="${id}" aria-labelledby="${id}--name">
${renderAreaHeading(area, { id, cycle: resolveAreaCycle(area.id), hasInk: false })}
<div class="empty">${renderEmptyStateArt(renderDrawing, renderWord)}${sentence}</div>
</section>`;
	};

	return { renderBriefArea, renderEmptyArea };
};
