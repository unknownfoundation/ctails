// Sections keep their record addresses as the reader moves from use to construction and choice.

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { renderWebSearch } from "../../../../shared/sources/render-web-search.mjs";
import {
	LINE_KIND_DEFINITION,
	SECTION_COMPARISON,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_RULES,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
} from "../consts/record-kinds.mjs";
import {
	buildSectionId,
	buildPanelSectionGroups,
	buildPartsSection,
	buildSectionHeading,
	buildStatementSection,
	resolveOwningComponent,
	selectLeadingUses,
} from "../engine/card-sections.mjs";
import { resolveSectionColumns } from "../engine/section-columns.mjs";
import { renderPanelKindMark } from "./kind-mark.mjs";
import { renderDetailSection } from "./section.mjs";

function buildSectionSearch(readRawWord) {
	const readHeadingText = (name) =>
		name.word ? readRawWord(name.word) : name.text;

	function renderSectionSearch({ kind, card, name, items, parentName }) {
		return renderWebSearch({
			subject: {
				type: "section",
				kind,
				service: card.name.text,
				subHeading: readHeadingText(name),
				parent: parentName && readHeadingText(parentName),
				items,
			},
			nameRef: parentName?.ref ?? name.ref,
			nameSubject: { subHeading: readHeadingText(parentName ?? name) },
			word: readRawWord,
			escape: formatHtmlText,
			mark: true,
		});
	}
	return renderSectionSearch;
}

function buildSectionContent({
	renderField,
	buildDomId,
	renderLabelledWord,
	formatWordList,
	renderNamedItems,
	renderLegacyId,
	renderStatementLine,
	renderComparisonTable,
}) {
	function renderUseList(section, pagePath) {
		return `<ul class="uses" data-wide-columns="${resolveSectionColumns("items", section.lines.length)}">${section.lines.map((record) => renderStatementLine(record, { at: pagePath, className: "use", tag: "li", sectionName: section.name })).join("")}</ul>`;
	}

	const renderDefaultValue = (value) =>
		`<p class="default">${renderLabelledWord("panel.default", { attrs: ' class="label"' })} ${renderField(value)}</p>`;

	function renderSettings(section, pagePath, partHeading) {
		const choiceHeading = partHeading === "h4" ? "h5" : "h6";
		return `<ul class="settings" data-wide-columns="${resolveSectionColumns("items", section.items.length)}">${section.items
			.map((setting) => {
				const value = setting.default
					? renderDefaultValue(setting.default)
					: "";
				const lines = setting.lines
					.map((record) =>
						renderStatementLine(record, {
							at: pagePath,
							className:
								record.kind === LINE_KIND_DEFINITION
									? "definition"
									: "more-line",
						}),
					)
					.join("");
				const choicesMarkup = setting.options.length
					? `<ul class="pairs options">${renderNamedItems(setting.options, { at: pagePath, heading: choiceHeading })}</ul>`
					: "";
				return `<li class="setting" id="${buildDomId(setting.id)}">${renderField(setting.name, { tag: partHeading, attrs: ` class="set-name"${renderLegacyId(setting)}` })}<div class="item-lines">${value}${lines}${choicesMarkup}</div></li>`;
			})
			.join("")}</ul>`;
	}

	function renderStatements(record, card, pagePath) {
		const { names, tracks } = buildStatementSection(record, card);
		const links = names.map((name) => renderField(name));
		const see = links.length
			? `<p class="see">${formatWordList(links)}</p>`
			: "";
		return `<div class="lines" data-wide-columns="${tracks}">${record.lines.map((statement) => renderStatementLine(statement, { at: pagePath, sectionName: record.name })).join("")}${see}</div>`;
	}

	function renderPartsList(
		record,
		{ headId, at: pagePath, renderComponentSections, partHeading, isNested },
	) {
		const { name, items } = record;
		const { selected, table, tracks } = buildPartsSection(record, isNested);
		const list = table
			? renderComparisonTable(table, { name, headId, items }) +
				items.map(renderComponentSections).join("")
			: `<ul class="pairs${record.form === RECORD_FORM_TYPES ? " type-defs" : ""}" data-wide-columns="${tracks}">${renderNamedItems(items, { at: pagePath, after: renderComponentSections, heading: partHeading })}</ul>`;
		return (selected ? renderDefaultValue(selected.name) : "") + list;
	}

	function renderSectionContent(
		record,
		card,
		{ headId, at: pagePath, renderComponentSections, partHeading, isNested },
	) {
		switch (record.form) {
			case RECORD_FORM_USE:
				return renderUseList(record, pagePath);
			case RECORD_FORM_COMPONENTS:
			case RECORD_FORM_TYPES:
				return renderPartsList(record, {
					headId,
					at: pagePath,
					renderComponentSections,
					partHeading,
					isNested,
				});
			case RECORD_FORM_SETTINGS:
				return renderSettings(record, pagePath, partHeading);
			case RECORD_FORM_RULES:
				return renderStatements(record, card, pagePath);
			default:
				throw new Error(
					`panel: the section ${record.id} of ${card.id} has the form ${record.form}, which the page does not draw`,
				);
		}
	}
	return renderSectionContent;
}

export function buildPanelView({
	renderField,
	buildDomId,
	renderLabelledWord,
	formatWordList,
	readRawWord,
	siteConfig,
	renderNamedItems,
	renderLegacyId,
	renderStatementLine,
	renderTargetLink,
	renderComparisonTable,
}) {
	const renderHeading = (name) =>
		name.word ? renderLabelledWord(name.word) : renderField(name);
	const renderSectionSearch = buildSectionSearch(readRawWord);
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

	function renderComponentLink(section, card, pagePath) {
		const component = resolveOwningComponent(section, card);
		if (!component) return "";
		return `<p class="component-link">${renderTargetLink({ part: component.id, name: component.name }, pagePath)}</p>`;
	}

	function renderCardSection(
		record,
		card,
		{
			at: pagePath,
			panelKind,
			owned = [],
			isNested = false,
			parentName,
			aliases = [],
		},
	) {
		const {
			id,
			isUse,
			heading,
			partHeading,
			searchKind,
			subjects,
			sectionsByComponent,
		} = buildSectionHeading({ record, card, isNested, owned });
		const renderComponentSections = (part) => {
			const sections = sectionsByComponent.get(part.id) ?? [];
			return sections.length
				? `<div class="component-sections">${sections.map((candidate) => renderCardSection(candidate, card, { at: pagePath, panelKind, isNested: true, parentName: part.name })).join("")}</div>`
				: "";
		};
		const content = renderSectionContent(record, card, {
			headId: `${id}--h`,
			at: pagePath,
			renderComponentSections,
			partHeading,
			isNested,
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
			body: renderComponentLink(record, card, pagePath) + content,
		});
	}

	// A use section leads the card, before the kinds.
	function renderUseSections(card, pagePath, choosing) {
		return selectLeadingUses(card, choosing, siteConfig.panelId.choose)
			.map(({ record, aliases }) =>
				renderCardSection(record, card, {
					at: pagePath,
					aliases,
				}),
			)
			.join("");
	}

	function renderGroupComparison(group, card) {
		const anchor = `${group.id}-comparison`;
		const id = buildSectionId(card, anchor);
		const body = renderComparisonTable(group.table, {
			name: group.name,
			headId: `${id}--h`,
			rowPrefix: `${anchor}/`,
			currentRow: card.id,
		});
		return renderDetailSection({
			id,
			title: renderField(group.name),
			body,
			afterBody: renderSectionSearch({
				kind: SECTION_COMPARISON,
				card,
				name: group.name,
				items: group.table.rows.map((row) => row.name.text),
			}),
			attrs: ' class="section group-comparison"',
		});
	}

	function renderPanel(entry, card, pagePath) {
		const { panelKind, id, label, records, comparison } = entry;
		const { owned, independent } = buildPanelSectionGroups(panelKind, records);
		const headId = `${id}--h`;
		const sections = independent.map((record) =>
			renderCardSection(record, card, { at: pagePath, panelKind, owned }),
		);
		const groupTable = comparison
			? renderGroupComparison(comparison, card)
			: "";
		return `<section class="panel" data-kind="${panelKind}" id="${id}" aria-labelledby="${headId}"><div class="kind-head"><h2 id="${headId}" tabindex="-1">${renderPanelKindMark(panelKind)}${renderLabelledWord(label)}</h2></div>
${sections.join("\n")}${groupTable}</section>`;
	}

	return { renderPanel, renderUseSections };
}
