// Reference sections follow the reading order and public addresses chosen for the service.

import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { SECTION_LIMITS } from "../consts/record-kinds.mjs";
import { resolveSectionColumns } from "./section-columns.mjs";

export const KIND_CHOOSE = "choose";
const KIND_PARTS = "parts";
export const KIND_COST = "cost";

// the forms a section's data takes
export const FORM_USE = "use";
const FORM_ELSE = "else";
export const FORM_COMPONENTS = "comps";
export const FORM_TYPES = "types";
export const FORM_SETTINGS = "settings";
export const FORM_RULES = "rules";

export const buildSectionId = (card, id) => buildDomId(card.id, id);

export function listUseRecords(card) {
	return card.panels.choose.filter((record) => record.form === FORM_USE);
}

export function prepareServicePanels(
	card,
	group,
	{ kinds, panelId, panelLabel },
) {
	const comparison = group?.table?.rows.some((row) => row.type === card.id)
		? group
		: null;
	const partGroups = card.panels.parts;
	const choosing = [
		...card.panels.choose.filter(
			(record) => record.form !== FORM_USE && record.form !== FORM_ELSE,
		),
		...partGroups.filter((record) => record.form === FORM_TYPES),
	];
	return kinds
		.map((kind) => ({
			kind,
			id: buildSectionId(card, panelId[kind]),
			label: panelLabel[kind],
			records:
				kind === KIND_CHOOSE
					? choosing
					: kind === KIND_PARTS
						? partGroups.filter((record) => record.form !== FORM_TYPES)
						: card.panels[kind],
			comparison: kind === KIND_CHOOSE ? comparison : null,
			pricing: kind === KIND_COST ? card.pricingPage : null,
		}))
		.filter(
			(entry) => entry.records.length || entry.comparison || entry.pricing,
		);
}

function selectLimitNames(card) {
	return card.panels.parts
		.filter((section) => section.form === FORM_TYPES && section.table)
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

export function resolveOwningComponent(section, card) {
	if (!section.component || section.form !== FORM_TYPES) return null;
	const component = card.panels.parts
		.filter((candidate) => candidate.form === FORM_COMPONENTS)
		.flatMap((candidate) => candidate.items)
		.find((part) => part.id === section.component);
	if (!component)
		throw new Error(
			`panel: ${card.id}/${section.id} names unknown component ${section.component}`,
		);
	return component;
}

function selectSearchSubjects(record) {
	return (
		record.table?.rows.map((row) => row.name.text) ??
		record.items?.map((item) => item.name.text) ??
		record.lines.flatMap((line) =>
			line.target?.name
				? [line.target.name.text]
				: line.kind === "cost-vs"
					? [line.claim.text]
					: [],
		)
	);
}

export function selectLeadingUses(card, choosing, choosingId) {
	const oldChoosing = buildSectionId(card, choosingId);
	return listUseRecords(card).map((record, index) => ({
		record,
		aliases: index === 0 && !choosing ? [oldChoosing, oldChoosing + "--h"] : [],
	}));
}

export function groupPanelSections(kind, records) {
	const owned =
		kind === KIND_PARTS ? records.filter((record) => record.component) : [];
	return {
		owned,
		independent: records.filter((record) => !owned.includes(record)),
	};
}

export function prepareStatementSection(record, card) {
	const names = record.id === SECTION_LIMITS ? selectLimitNames(card) : [];
	return {
		names,
		tracks: resolveSectionColumns(
			"prose",
			record.lines.length + Number(names.length > 0),
		),
	};
}

export function preparePartsSection(record, isNested) {
	return {
		selected: resolveDefaultType(record),
		table: record.table,
		tracks: resolveSectionColumns(
			isNested ? "nested" : "items",
			record.items.length,
		),
	};
}

export function prepareSectionHeading(record, card, isNested, owned) {
	const sectionsByComponent = new Map();
	for (const section of owned) {
		const children = sectionsByComponent.get(section.component) ?? [];
		children.push(section);
		sectionsByComponent.set(section.component, children);
	}
	const isUse = record.form === FORM_USE;
	return {
		id: buildSectionId(card, record.id),
		isUse,
		heading: isUse ? "h2" : isNested ? "h5" : "h3",
		partHeading: isNested ? "h6" : "h4",
		sectionsByComponent,
		searchKind: record.form === FORM_RULES ? record.id : record.form,
		subjects: selectSearchSubjects(record),
	};
}
