// Which of Soup's records refer to which: a card to its group and to each service its lines point to, a group to the cards its comparison rows describe. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";

/** @typedef {import("../../../shared/build/select-held-records.mjs").ListToSettle} ListToSettle */
/** @typedef {import("../../../shared/build/select-held-records.mjs").LeftOutReport} LeftOutReport */
/** @typedef {import("../../../shared/build/select-held-records.mjs").CheckedList} CheckedList */
/** @typedef {{id: string, area: Record<string, any>, groups: CheckedList, terms: CheckedList, cards: CheckedList}} AreaFile */

/**
 * @typedef {object} HeldReference
 * @property {Record<string, any>} index the site's index, with the assets that hold
 * @property {unknown[]} uncovered the uncovered entries that hold
 * @property {{area: Record<string, any>, cards: Record<string, any>[]}[]} areas each area, in the index's order, with the groups and terms that hold, and the cards that hold
 */

// Each area file settles its groups, its terms and its cards.
const LISTS_PER_AREA = 3;

/** @typedef {{lines?: Record<string, any>[]}} LineHolder */
/** @param {Record<string, any>} card @returns {string[]} the services the lines of a card point to */
const listTargetedServices = ({ panels }) =>
	[
		.../** @type {LineHolder[]} */ (panels.choose ?? []).flatMap(
			(entry) => entry.lines ?? [],
		),
		.../** @type {{items?: LineHolder[]}[]} */ (panels.parts ?? []).flatMap(
			(part) => (part.items ?? []).flatMap((item) => item.lines ?? []),
		),
		.../** @type {LineHolder[]} */ (panels.rules ?? []).flatMap(
			(entry) => entry.lines ?? [],
		),
	].flatMap(({ target }) => (target?.service ? [target.service] : []));

/**
 * @param {(path: string) => any} readRecord reads one JSON file of the site's data folder by its path inside it
 * @param {{report?: LeftOutReport}} [options] where what is left out is kept
 * @returns {HeldReference}
 */
export const selectHeldReference = (readRecord, { report } = {}) => {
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
	/** @type {ListToSettle[]} */
	const lists = [
		{ ...assets, identify: (asset) => `asset ${asset.id}` },
		{ ...uncovered, identify: (entry) => `uncovered ${entry.id}` },
		...areaFiles.flatMap(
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
		),
	];
	const [heldAssets, heldUncovered, ...heldLists] = selectHeldLists(lists, {
		report,
	});
	return {
		index: { ...index, assets: heldAssets.kept },
		uncovered: heldUncovered.kept,
		areas: areaFiles.map(({ area }, position) => {
			const [groups, terms, cards] = heldLists.slice(
				position * LISTS_PER_AREA,
				(position + 1) * LISTS_PER_AREA,
			);
			return {
				area: { ...area, groups: groups.kept, terms: terms.kept },
				cards: /** @type {Record<string, any>[]} */ (cards.kept),
			};
		}),
	};
};
