// Reference sections follow the reading order and public addresses chosen for the service.
import { resolvePartLineClass } from "./statement-labels.mjs";
import {
	RECORD_FORM_SETTINGS,
	LINE_KIND_COST_VS,
	PANEL_CHOOSE,
	PANEL_COST,
	PANEL_PARTS,
	RECORD_FORM_RULES,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_ELSE,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
	SECTION_LIMITS,
} from "../../../consts/record-kinds.mjs";
import {
	TRACK_NESTED,
	TRACK_ITEMS,
	TRACK_PROSE,
} from "../consts/comparison.mjs";
import { buildDomId } from "../../../../shared/addresses/addresses.mjs";
import { resolveSectionColumns } from "./section-columns.mjs";

export const TOP_SECTION_HEADING = "h3";

const buildSectionId = (card, id) => buildDomId(card.id, id);

const selectLimitNames = (card) => {
	return card.panels.parts
		.filter((section) => section.form === RECORD_FORM_TYPES && section.table)
		.map((section) => section.name)
		.filter(Boolean);
};

const resolveDefaultType = (record) => {
	const { defaultType, items } = record;
	const selected = defaultType
		? items.find((item) => item.id === defaultType)
		: null;
	return selected;
};

const findOwningComponent = (section, card) => {
	const component = card.panels.parts
		.filter((candidate) => candidate.form === RECORD_FORM_COMPONENTS)
		.flatMap((candidate) => candidate.items)
		.find((part) => part.id === section.component);
	return component;
};

const selectSearchSubjects = (record) => {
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
};

export const buildSectionHeadingId = (id) => `${id}--h`;

export const listUseRecords = (card) => {
	return card.panels.choose.filter((record) => record.form === RECORD_FORM_USE);
};

export const buildServicePanels = (
	card,
	group,
	{ kinds, panelId, panelLabel },
) => {
	const comparison = group.table?.rows.some((row) => row.type === card.id)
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
};

export const resolveOwningComponent = (section, card) => {
	if (!section.component || section.form !== RECORD_FORM_TYPES) return null;
	return findOwningComponent(section, card);
};

export const selectLeadingUses = (card, choosing, choosingId) => {
	const oldChoosing = buildSectionId(card, choosingId);
	return listUseRecords(card).map((record, index) => ({
		record,
		aliases:
			index === 0 && !choosing
				? [oldChoosing, buildSectionHeadingId(oldChoosing)]
				: [],
	}));
};

export const buildPanelSectionGroups = (panelKind, records) => {
	const owned =
		panelKind === PANEL_PARTS
			? records.filter((record) => record.component)
			: [];
	return {
		owned,
		independent: records.filter((record) => !owned.includes(record)),
	};
};

export const buildStatementSection = (record, card) => {
	const names = record.id === SECTION_LIMITS ? selectLimitNames(card) : [];
	return {
		names,
		tracks: resolveSectionColumns(
			TRACK_PROSE,
			record.lines.length + Number(names.length > 0),
		),
	};
};

export const buildPartsSection = (record, isNested) => {
	return {
		selected: resolveDefaultType(record),
		table: record.table,
		tracks: resolveSectionColumns(
			isNested ? TRACK_NESTED : TRACK_ITEMS,
			record.items.length,
		),
	};
};

export const resolveSectionSearchKind = (record) =>
	record.form === RECORD_FORM_RULES ? record.id : record.form;

export const buildSectionHeading = ({ record, card, isNested, owned }) => {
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
		return TOP_SECTION_HEADING;
	};
	return {
		id: buildSectionId(card, record.id),
		isUse,
		heading: resolveHeadingTag(),
		partHeading: isNested ? "h6" : "h4",
		choiceHeading: isNested ? "h6" : "h5",
		sectionsByComponent,
		searchKind: resolveSectionSearchKind(record),
		subjects: selectSearchSubjects(record),
	};
};

export const buildSectionPresentation = (
	record,
	card,
	{ owned = [], isNested = false, parentName, aliases = [] } = {},
) => {
	const heading = buildSectionHeading({ record, card, isNested, owned });
	const children = new Map(
		[...heading.sectionsByComponent].map(([component, sections]) => [
			component,
			sections.map((section) =>
				buildSectionPresentation(section, card, {
					isNested: true,
					parentName: findOwningComponent(section, card).name,
				}),
			),
		]),
	);
	const parentComponent = resolveOwningComponent(record, card);
	let content;
	switch (record.form) {
		case RECORD_FORM_USE:
			content = {
				tracks: resolveSectionColumns(TRACK_ITEMS, record.lines.length),
			};
			break;
		case RECORD_FORM_COMPONENTS:
		case RECORD_FORM_TYPES:
			content = buildPartsSection(record, isNested);
			break;
		case RECORD_FORM_SETTINGS:
			content = {
				tracks: resolveSectionColumns(TRACK_ITEMS, record.items.length),
				settings: record.items.map((setting) => ({
					setting,
					lines: setting.lines.map((line) => ({
						line,
						className: resolvePartLineClass(line),
					})),
				})),
			};
			break;
		case RECORD_FORM_RULES:
			content = buildStatementSection(record, card);
			break;
		default:
			throw new Error(
				`panel: the section ${record.id} of ${card.id} has the form ${record.form}, which the page does not draw`,
			);
	}
	return {
		record,
		heading,
		children,
		component: parentComponent,
		content,
		parentName,
		aliases,
	};
};

export const buildPanelPresentation = (entry, card) => {
	const { owned, independent } = buildPanelSectionGroups(
		entry.panelKind,
		entry.records,
	);
	const group = entry.comparison;
	const comparison = group
		? {
				group,
				heading: TOP_SECTION_HEADING,
				anchor: `${group.id}-comparison`,
				id: buildSectionId(card, `${group.id}-comparison`),
				subjects: group.table.rows.map((row) => row.name.text),
			}
		: null;
	return {
		...entry,
		comparison,
		sections: independent.map((record) =>
			buildSectionPresentation(record, card, { owned }),
		),
	};
};
