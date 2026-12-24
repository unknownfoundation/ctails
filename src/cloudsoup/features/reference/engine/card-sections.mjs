// Reference sections follow the reading order and public addresses chosen for the service.

import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import {
	SECTION_LIMITS,
	PANEL_CHOOSE,
	PANEL_PARTS,
	PANEL_COST,
	RECORD_FORM_USE,
	RECORD_FORM_ELSE,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_TYPES,
	RECORD_FORM_RULES,
	LINE_KIND_COST_VS,
} from "../consts/record-kinds.mjs";
import { resolveSectionColumns } from "./section-columns.mjs";

export const buildSectionId = (card, id) => buildDomId(card.id, id);

export function listUseRecords(card) {
	return card.panels.choose.filter((record) => record.form === RECORD_FORM_USE);
}

export function buildServicePanels(
	card,
	group,
	{ kinds, panelId, panelLabel },
) {
	// A section of any form is drawn under its component, so an unknown component would drop the section silently.
	for (const section of Object.values(card.panels).flat())
		if (section.component) findOwningComponent(section, card);
	const comparison = group?.table?.rows.some((row) => row.type === card.id)
		? group
		: null;
	const partGroups = card.panels.parts;
	const choosing = [
		...card.panels.choose.filter(
			(record) =>
				record.form !== RECORD_FORM_USE && record.form !== RECORD_FORM_ELSE,
		),
		...partGroups.filter((record) => record.form === RECORD_FORM_TYPES),
	];
	return kinds
		.map((panelKind) => {
			const listPanelRecords = () => {
				if (panelKind === PANEL_CHOOSE) {
					return choosing;
				}
				if (panelKind === PANEL_PARTS) {
					return partGroups.filter(
						(record) => record.form !== RECORD_FORM_TYPES,
					);
				}
				return card.panels[panelKind];
			};
			return {
				panelKind,
				id: buildSectionId(card, panelId[panelKind]),
				label: panelLabel[panelKind],
				records: listPanelRecords(),
				comparison: panelKind === PANEL_CHOOSE ? comparison : null,
				pricing: panelKind === PANEL_COST ? card.pricingPage : null,
			};
		})
		.filter(
			(entry) => entry.records.length || entry.comparison || entry.pricing,
		);
}

function selectLimitNames(card) {
	return card.panels.parts
		.filter((section) => section.form === RECORD_FORM_TYPES && section.table)
		.map((section) => section.name);
}

function resolveDefaultType(record) {
	const { defaultType, items } = record;
	const selected = defaultType
		? items.find((item) => item.id === defaultType)
		: null;
	if (defaultType && !selected)
		throw new Error(
			`section ${record.id} names unknown default type ${defaultType}`,
		);
	return selected;
}

function findOwningComponent(section, card) {
	const component = card.panels.parts
		.filter((candidate) => candidate.form === RECORD_FORM_COMPONENTS)
		.flatMap((candidate) => candidate.items)
		.find((part) => part.id === section.component);
	if (!component)
		throw new Error(
			`panel: ${card.id}/${section.id} names unknown component ${section.component}`,
		);
	return component;
}

export function resolveOwningComponent(section, card) {
	if (!section.component || section.form !== RECORD_FORM_TYPES) return null;
	return findOwningComponent(section, card);
}

function selectSearchSubjects(record) {
	return (
		record.table?.rows.map((row) => row.name.text) ??
		record.items?.map((item) => item.name.text) ??
		record.lines.flatMap((line) => {
			if (line.target?.name) {
				return [line.target.name.text];
			}
			if (line.kind === LINE_KIND_COST_VS) {
				return [line.claim.text];
			}
			return [];
		})
	);
}

export function selectLeadingUses(card, choosing, choosingId) {
	const oldChoosing = buildSectionId(card, choosingId);
	return listUseRecords(card).map((record, index) => ({
		record,
		aliases: index === 0 && !choosing ? [oldChoosing, `${oldChoosing}--h`] : [],
	}));
}

export function buildPanelSectionGroups(panelKind, records) {
	const owned =
		panelKind === PANEL_PARTS
			? records.filter((record) => record.component)
			: [];
	return {
		owned,
		independent: records.filter((record) => !owned.includes(record)),
	};
}

export function buildStatementSection(record, card) {
	const names = record.id === SECTION_LIMITS ? selectLimitNames(card) : [];
	return {
		names,
		tracks: resolveSectionColumns(
			"prose",
			record.lines.length + Number(names.length > 0),
		),
	};
}

export function buildPartsSection(record, isNested) {
	return {
		selected: resolveDefaultType(record),
		table: record.table,
		tracks: resolveSectionColumns(
			isNested ? "nested" : "items",
			record.items.length,
		),
	};
}

export function buildSectionHeading({ record, card, isNested, owned }) {
	const sectionsByComponent = new Map();
	for (const section of owned) {
		const children = sectionsByComponent.get(section.component) ?? [];
		children.push(section);
		sectionsByComponent.set(section.component, children);
	}
	const isUse = record.form === RECORD_FORM_USE;
	const resolveHeadingTag = () => {
		if (isUse) {
			return "h2";
		}
		if (isNested) {
			return "h5";
		}
		return "h3";
	};
	return {
		id: buildSectionId(card, record.id),
		isUse,
		heading: resolveHeadingTag(),
		partHeading: isNested ? "h6" : "h4",
		sectionsByComponent,
		searchKind: record.form === RECORD_FORM_RULES ? record.id : record.form,
		subjects: selectSearchSubjects(record),
	};
}
