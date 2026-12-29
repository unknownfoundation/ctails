// Sections keep their record addresses as the reader moves from use to construction and choice.
import { buildSectionHeadingId } from "../engine/card-sections.mjs";

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import {
	SECTION_COMPARISON,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
} from "../../../consts/record-kinds.mjs";
import { renderPanelKindMark } from "./kind-mark.mjs";
import { renderDetailSection } from "./section.mjs";

const buildSectionContent = ({
	renderField,
	buildDomId,
	renderLabelledWord,
	formatWordList,
	renderNamedItems,
	renderLegacyId,
	renderStatementLine,
	renderComparisonTable,
}) => {
	const renderUseList = (section, pagePath, { tracks }) => {
		return `<ul class="uses" data-wide-columns="${tracks}">${section.lines.map((record) => renderStatementLine(record, { at: pagePath, className: "use", tag: "li", sectionName: section.name })).join("")}</ul>`;
	};

	const renderDefaultValue = (value) =>
		`<p class="default">${renderLabelledWord("panel.default", { attrs: ' class="label"' })} ${renderField(value)}</p>`;

	const renderSettings = (
		{ tracks, settings },
		pagePath,
		{ partHeading, choiceHeading },
	) => {
		return `<ul class="settings" data-wide-columns="${tracks}">${settings
			.map(({ setting, lines: preparedLines }) => {
				const value = setting.default
					? renderDefaultValue(setting.default)
					: "";
				const lines = preparedLines
					.map(({ line, className }) =>
						renderStatementLine(line, {
							at: pagePath,
							className,
						}),
					)
					.join("");
				const choicesMarkup = setting.options.length
					? `<ul class="pairs options">${renderNamedItems(setting.options, { at: pagePath, heading: choiceHeading })}</ul>`
					: "";
				return `<li class="setting" id="${buildDomId(setting.id)}">${renderField(setting.name, { tag: partHeading, attrs: ` class="set-name"${renderLegacyId(setting)}` })}<div class="item-lines">${value}${lines}${choicesMarkup}</div></li>`;
			})
			.join("")}</ul>`;
	};

	const renderStatements = (record, pagePath, { names, tracks }) => {
		const links = names.map((name) => renderField(name));
		const see = links.length
			? `<p class="see">${formatWordList(links)}</p>`
			: "";
		return `<div class="lines" data-wide-columns="${tracks}">${record.lines.map((statement) => renderStatementLine(statement, { at: pagePath, sectionName: record.name })).join("")}${see}</div>`;
	};

	const renderPartsList = (
		record,
		{ headId, at: pagePath, renderComponentSections, partHeading, content },
	) => {
		const { name, items } = record;
		const { selected, table, tracks } = content;
		const list = table
			? renderComparisonTable(table, { name, headId, items }) +
				items.map(renderComponentSections).join("")
			: `<ul class="pairs${record.form === RECORD_FORM_TYPES ? " type-defs" : ""}" data-wide-columns="${tracks}">${renderNamedItems(items, { at: pagePath, after: renderComponentSections, heading: partHeading })}</ul>`;
		return (selected ? renderDefaultValue(selected.name) : "") + list;
	};

	const renderSectionContent = (
		record,
		{
			headId,
			at: pagePath,
			renderComponentSections,
			partHeading,
			choiceHeading,
			content,
		},
	) => {
		switch (record.form) {
			case RECORD_FORM_USE:
				return renderUseList(record, pagePath, content);
			case RECORD_FORM_COMPONENTS:
			case RECORD_FORM_TYPES:
				return renderPartsList(record, {
					headId,
					at: pagePath,
					renderComponentSections,
					partHeading,
					content,
				});
			case RECORD_FORM_SETTINGS:
				return renderSettings(content, pagePath, {
					partHeading,
					choiceHeading,
				});
			default:
				return renderStatements(record, pagePath, content);
		}
	};
	return renderSectionContent;
};

export const buildPanelView = ({
	renderField,
	buildDomId,
	renderLabelledWord,
	formatWordList,
	buildSectionSearchLink,
	renderNamedItems,
	renderLegacyId,
	renderStatementLine,
	renderTargetLink,
	renderComparisonTable,
}) => {
	const renderHeading = (name) => {
		if (!name) return "";
		return name.word ? renderLabelledWord(name.word) : renderField(name);
	};
	const renderSectionSearch = (section) =>
		renderWebSearch({
			...buildSectionSearchLink(section),
			escape: formatHtmlText,
			mark: true,
		});
	const renderSectionContent = buildSectionContent({
		renderField,
		buildDomId,
		renderLabelledWord,
		formatWordList,
		renderNamedItems,
		renderLegacyId,
		renderStatementLine,
		renderComparisonTable,
	});

	const renderComponentLink = (component, pagePath) => {
		if (!component) return "";
		return `<p class="component-link">${renderTargetLink({ part: component.id, name: component.name }, pagePath)}</p>`;
	};

	const renderCardSection = (model, card, pagePath) => {
		const {
			record,
			heading: headingModel,
			children,
			component,
			content: preparedContent,
			parentName,
			aliases,
		} = model;
		const {
			id,
			isUse,
			heading,
			partHeading,
			choiceHeading,
			searchKind,
			subjects,
		} = headingModel;
		const renderComponentSections = (part) => {
			const sections = children.get(part.id) ?? [];
			return sections.length
				? `<div class="component-sections">${sections.map((candidate) => renderCardSection(candidate, card, pagePath)).join("")}</div>`
				: "";
		};
		const content = renderSectionContent(record, {
			headId: buildSectionHeadingId(id),
			at: pagePath,
			renderComponentSections,
			partHeading,
			choiceHeading,
			content: preparedContent,
		});
		return renderDetailSection({
			id,
			aliases,
			afterBody: renderSectionSearch({
				kind: searchKind,
				card,
				name: record.name,
				items: subjects,
				parentName,
			}),
			title: renderHeading(record.name),
			heading,
			attrs: ` class="section${isUse ? " use-section" : ""}" data-form="${record.form}"`,
			body: renderComponentLink(component, pagePath) + content,
		});
	};

	// A use section leads the card, before the kinds.
	const renderUseSections = (sections, card, pagePath) => {
		return sections
			.map((section) => renderCardSection(section, card, pagePath))
			.join("");
	};

	const renderGroupComparison = (
		{ group, anchor, id, subjects, heading },
		card,
	) => {
		const body = renderComparisonTable(group.table, {
			name: group.name,
			headId: buildSectionHeadingId(id),
			rowPrefix: `${anchor}/`,
			currentRow: card.id,
		});
		return renderDetailSection({
			id,
			heading,
			title: renderField(group.name),
			body,
			afterBody: renderSectionSearch({
				kind: SECTION_COMPARISON,
				card,
				name: group.name,
				items: subjects,
			}),
			attrs: ' class="section group-comparison"',
		});
	};

	const renderKindHead = (headId, panelKind, label) =>
		`<div class="kind-head"><h2 id="${headId}" tabindex="-1">${renderPanelKindMark(panelKind)}${renderLabelledWord(label)}</h2></div>`;

	const renderPanel = (entry, card, pagePath) => {
		const {
			panelKind,
			id,
			label,
			sections: preparedSections,
			comparison,
		} = entry;
		const headId = buildSectionHeadingId(id);
		const sections = preparedSections.map((section) =>
			renderCardSection(section, card, pagePath),
		);
		const groupTable = comparison
			? renderGroupComparison(comparison, card)
			: "";
		return `<section class="panel" data-kind="${panelKind}" id="${id}" aria-labelledby="${headId}">${renderKindHead(headId, panelKind, label)}
${sections.join("\n")}${groupTable}</section>`;
	};

	return { renderPanel, renderUseSections };
};
