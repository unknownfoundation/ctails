// Which of Soup's records refer to which: a card to its group and to each service its lines point to, a group to the cards its comparison rows describe. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";
import { readSectionWebSearchRule } from "./sources.mjs";
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../../shared/consts/replacement-status.mjs";
import {
	PANEL_CHOOSE,
	RECORD_FORM_RULES,
	resolveSectionSearchKind,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_ELSE,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
} from "../../features/reference/reference.mjs";
import { buildUncoveredService } from "../../features/search/search.mjs";
import { findWord } from "./locales.mjs";
import { listSectionStatements } from "./card-evidence.mjs";

/** @typedef {import("../../../shared/build/select-held-records.mjs").ListToSettle} ListToSettle */
/** @typedef {import("../../../shared/build/left-out-report.mjs").LeftOutReport} LeftOutReport */
/** @typedef {import("../../../shared/build/select-held-records.mjs").CheckedList} CheckedList */
/** @typedef {{id: string, area: Record<string, any>, groups: CheckedList, terms: CheckedList, cards: CheckedList}} AreaFile */

/**
 * @typedef {object} HeldReference
 * @property {Record<string, any>} index the site's index, with the assets that hold
 * @property {unknown[]} uncovered the uncovered entries that hold
 * @property {{area: Record<string, any>, cards: Record<string, any>[]}[]} areas each area, in the index's order, with the groups and terms that hold, and the cards that hold
 */

const SECTION_FORMS = Object.freeze([
	RECORD_FORM_USE,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_TYPES,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_RULES,
]);

/** @typedef {{lines?: Record<string, any>[]}} LineHolder */
/** @param {Record<string, any>} card @returns {string[]} the services the lines of a card point to */
const listTargetedServices = ({ panels }) =>
	[
		.../** @type {LineHolder[]} */ (panels.choose).flatMap(
			(entry) => entry.lines,
		),
		.../** @type {{items?: LineHolder[]}[]} */ (panels.parts).flatMap((part) =>
			part.items.flatMap((item) => item.lines),
		),
		.../** @type {LineHolder[]} */ (panels.rules).flatMap(
			(entry) => entry.lines,
		),
	].flatMap(({ target }) => (target?.service ? [target.service] : []));

/** @typedef {{file: string, id: string, report: LeftOutReport}} SectionReport */

/** @param {Record<string, any>} section @param {string} panel @param {SectionReport} context */
const isDisplayableSection = (section, panel, { file, id, report }) => {
	if (
		SECTION_FORMS.includes(section.form) ||
		(panel === PANEL_CHOOSE && section.form === RECORD_FORM_ELSE)
	)
		return true;
	report.leftOut.push({
		file: `${file}.form`,
		id,
		error: `Unknown section form ${section.form}`,
	});
	return false;
};

/** @param {Record<string, any>} section @param {SectionReport} context */
const applySectionWordOmissions = (section, { file, id, report }) => {
	if (
		Object.hasOwn(section.name, "word") &&
		findWord(section.name.word) === undefined
	) {
		report.leftOut.push({
			file: `${file}.name.word`,
			id,
			error: `Unknown word ${section.name.word}`,
		});
		section.name = null;
	} else if (
		typeof section.name.text === "string" &&
		!section.name.text.trim()
	) {
		report.leftOut.push({
			file: `${file}.name`,
			id,
			error: "Empty section name",
		});
		section.name = null;
	}
	const lines = listSectionStatements(section);
	for (const line of lines) {
		if (
			Object.hasOwn(line.label, "word") &&
			findWord(line.label.word) === undefined
		) {
			report.leftOut.push({
				file: `${file}.lines.label.word`,
				id: `${id}/${line.id}`,
				error: `Unknown word ${line.label.word}`,
			});
			line.label = null;
		}
	}
};

/** @param {Record<string, any>} section @param {Set<string>} componentIds @param {SectionReport} context */
const applySectionTargetOmissions = (
	section,
	componentIds,
	{ file, id, report },
) => {
	if (section.component && !componentIds.has(section.component)) {
		report.leftOut.push({
			file: `${file}.component`,
			id,
			error: `Unknown component ${section.component}`,
		});
		section.component = undefined;
	}
	if (
		section.defaultType &&
		!section.items.some(({ id: typeId }) => typeId === section.defaultType)
	) {
		report.leftOut.push({
			file: `${file}.defaultType`,
			id,
			error: `Unknown default type ${section.defaultType}`,
		});
		section.defaultType = undefined;
	}
};

// The published card keeps every drawable part of its held record.
/** @param {Record<string, any>} original @param {string} areaId @param {LeftOutReport} report */
const buildHeldCard = (original, areaId, report) => {
	const card = structuredClone(original);
	const cardFile = `cards/${areaId}.json`;
	if (!card.name.text.trim())
		report.leftOut.push({
			file: `${cardFile}.name`,
			id: card.id,
			error:
				"Empty card name; heading, title name and name-dependent web searches left out",
		});
	const componentIds = new Set(
		card.panels.parts
			.filter((section) => section.form === RECORD_FORM_COMPONENTS)
			.flatMap((section) => section.items.map(({ id }) => id)),
	);
	for (const [panel, records] of Object.entries(
		/** @type {Record<string, any[]>} */ (card.panels),
	)) {
		const file = `${cardFile}.panels.${panel}`;
		card.panels[panel] = records.filter((section) => {
			const context = { file, id: `${card.id}/${section.id}`, report };
			if (!isDisplayableSection(section, panel, context)) return false;
			applySectionWordOmissions(section, context);
			applySectionTargetOmissions(section, componentIds, context);
			const kind = resolveSectionSearchKind(section);
			if (readSectionWebSearchRule(kind) === undefined)
				report.leftOut.push({
					file,
					id: context.id,
					error: `No Search the web rule ${kind}`,
				});
			return true;
		});
	}
	for (const part of ["notes", "partNotes"]) {
		for (const note of card[part]) {
			const id = `${card.id}/${note.id}`;
			if (note.entry && !note.name.text.trim())
				report.leftOut.push({
					file: `${cardFile}.${part}`,
					id,
					error: "Empty source link name",
				});
			if (findWord(note.status.word) === undefined) {
				report.leftOut.push({
					file: `${cardFile}.${part}.status.word`,
					id,
					error: `Unknown word ${note.status.word}`,
				});
				note.status = null;
			}
		}
	}
	return card;
};

/** @param {Record<string, any>[]} entries @param {LeftOutReport} report */
const selectUncoveredEntries = (entries, report) => {
	return entries.filter((entry) => {
		const id = entry.id;
		if (!entry.name.trim()) {
			report.leftOut.push({
				file: "search/uncovered.json.name",
				id,
				error: "Empty entry name; uncovered search entry left out",
			});
			return false;
		}
		const prepared = buildUncoveredService(entry);
		if (entry.page && prepared.source === null)
			report.leftOut.push({
				file: "search/uncovered.json.page_role",
				id,
				error: `Unknown page role ${entry.page_role}`,
			});
		if (prepared.status === null)
			report.leftOut.push({
				file: "search/uncovered.json.status",
				id,
				error: `Unknown retirement status ${entry.status}`,
			});
		if (
			prepared.replacement !== null ||
			entry.replacement_status === REPLACEMENT_NOT_RECORDED
		)
			return true;
		const isNamed = entry.replacement_status === REPLACEMENT_NAMED;
		const isNoneNamed = entry.replacement_status === REPLACEMENT_NONE;
		let error = `Unknown replacement status ${entry.replacement_status}`;
		if (isNamed) error = "Missing named replacement";
		else if (isNoneNamed) error = "Unexpected replacement destination";
		report.leftOut.push({
			file:
				isNamed || isNoneNamed
					? "search/uncovered.json.replacement"
					: "search/uncovered.json.replacement_status",
			id,
			error,
		});
		return true;
	});
};

/**
 * @param {(path: string) => any} readRecord reads one JSON file of the site's data folder by its path inside it
 * @param {{report: LeftOutReport}} options where what is left out is kept
 * @returns {HeldReference}
 */
export const selectHeldReference = (readRecord, { report }) => {
	/** @type {Map<string, any>} */
	const schemas = new Map();
	/** @param {string} kind */
	const readSchema = (kind) => {
		if (!schemas.has(kind))
			schemas.set(kind, readRecord(`schemas/${kind}.schema.json`));
		return schemas.get(kind);
	};
	const index = readRecord("index.json");
	const [assets] = checkRecordLists({
		file: "index.json",
		schema: readSchema("index"),
		value: index,
		listPaths: ["assets"],
	});
	const [uncovered] = checkRecordLists({
		file: "search/uncovered.json",
		schema: readSchema("uncovered"),
		value: readRecord("search/uncovered.json"),
		listPaths: [""],
	});
	/** @type {AreaFile[]} */
	const areaFiles = index.areas.map(
		/** @param {string} id */ (id) => {
			const area = readRecord(`areas/${id}.json`);
			const [groups, terms] = checkRecordLists({
				file: `areas/${id}.json`,
				schema: readSchema("area"),
				value: area,
				listPaths: ["groups", "terms"],
			});
			const [cards] = checkRecordLists({
				file: `cards/${id}.json`,
				schema: readSchema("cards"),
				value: readRecord(`cards/${id}.json`),
				listPaths: [""],
			});
			return { id, area, groups, terms, cards };
		},
	);
	// Identities are unique across the lists selected together: a group and a term carry their area.
	const areaLists = areaFiles.map(
		/** @returns {ListToSettle[]} */ ({ id, groups, terms, cards }) => [
			{
				...groups,
				identify: (group) => `${id}/${group.id}`,
				references: (group) =>
					(group.table?.rows ?? []).map(
						(/** @type {{type: string}} */ row) => row.type,
					),
			},
			{ ...terms, identify: (term) => `${id} term ${term.id}` },
			{
				...cards,
				identify: (card) => card.id,
				references: (card) => [
					`${id}/${card.group}`,
					...listTargetedServices(card),
				],
			},
		],
	);
	/** @type {ListToSettle[]} */
	const lists = [
		{ ...assets, identify: (asset) => `asset ${asset.id}` },
		{ ...uncovered, identify: (entry) => `uncovered ${entry.id}` },
		...areaLists.flat(),
	];
	const settled = selectHeldLists(lists, { report });
	const [heldAssets, heldUncovered] = settled;
	const heldByList = new Map(
		lists.map((list, position) => [list, settled[position]]),
	);
	const uncoveredEntries = selectUncoveredEntries(
		/** @type {Record<string, any>[]} */ (heldUncovered.kept),
		report,
	);
	return {
		index: { ...index, assets: heldAssets.kept },
		uncovered: uncoveredEntries,
		areas: areaFiles.map(({ id, area }, position) => {
			const [groups, terms, cards] = areaLists[position].map((list) =>
				heldByList.get(list),
			);
			for (const group of /** @type {Record<string, any>[]} */ (groups.kept))
				if (group.table && !group.name.text.trim())
					report.leftOut.push({
						file: `areas/${id}.json.groups.name`,
						id: group.id,
						error: "Empty group comparison name",
					});
			const keptCards = /** @type {Record<string, any>[]} */ (cards.kept).map(
				(card) => buildHeldCard(card, id, report),
			);
			return {
				area: { ...area, groups: groups.kept, terms: terms.kept },
				cards: keptCards,
			};
		}),
	};
};
