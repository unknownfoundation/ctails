// Which of Forest's records refer to which: a card to its page and its area, an area to its cards, a place of the deck to the card it begins with. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";
import {
	requireValidChoiceIds,
	requireWrongChoices,
} from "../../features/table/table.mjs";

/** @typedef {import("../../../shared/build/left-out-report.mjs").LeftOutReport} LeftOutReport */
/** @typedef {import("../../../shared/build/select-held-records.mjs").CheckedList} CheckedList */

/** @param {CheckedList} pages @param {CheckedList} cards */
const checkPageServices = (pages, cards) => {
	const byId = new Map(
		cards.records.flatMap((record, index) => {
			if (cards.failures.has(index)) return [];
			const card = /** @type {Record<string, any>} */ (record);
			return [[card.id, card.service]];
		}),
	);
	for (const [index, record] of pages.records.entries()) {
		if (pages.failures.has(index)) continue;
		const page = /** @type {Record<string, any>} */ (record);
		const expected = byId.get(page.id);
		if (expected !== undefined && page.service.id !== expected)
			pages.failures.set(
				index,
				`service.id ${page.service.id} differs from card service ${expected}`,
			);
		else if (!(page.prompt.ask.trim() || page.prompt.clue?.trim()))
			pages.failures.set(index, "prompt: both ask and clue are blank");
	}
};

/**
 * @typedef {object} HeldForestRecords
 * @property {Record<string, any>[]} pages the pages that hold
 * @property {Record<string, any>[]} cards the cards that hold
 * @property {Record<string, any>[]} areas the areas that hold
 * @property {Record<string, any>[]} places the places of the deck that hold
 * @property {Record<string, any>} review the review record, with the places that hold
 * @property {Record<string, any>[]} names the name suggestions that hold
 * @property {Record<string, any>[]} asks the asks that hold
 * @property {Record<string, any>} book the rule book
 */

// A place that begins with a card refers to it; one that begins with none refers to no card.
/** @param {{first: string | null}} place @returns {string[]} */
const listFirstCard = ({ first }) => (first === null ? [] : [`card ${first}`]);

/**
 * @param {object} input
 * @param {(name: string) => any} input.readRecord reads one record of the site's data by its name without the extension
 * @param {(name: string) => any} input.readSchema reads one schema of the site's data by its name without the extension
 * @param {number} input.wrongChoiceCount the game's configured number of wrong choices
 * @param {LeftOutReport} input.report where what is left out is kept
 * @returns {HeldForestRecords}
 */
export const selectHeldForestRecords = ({
	readRecord,
	readSchema,
	wrongChoiceCount,
	report,
}) => {
	/** @param {string} name @param {string[]} listPaths */
	const checkFile = (name, listPaths) => {
		const record = readRecord(name);
		const lists = checkRecordLists({
			file: `${name}.json`,
			schema: readSchema(name),
			value: record,
			listPaths,
		});
		return { record, lists };
	};
	const {
		lists: [pages],
	} = checkFile("deck/pages", [""]);
	const {
		lists: [cards],
	} = checkFile("deck/cards", [""]);
	const cardIds = new Map();
	for (const record of cards.records) {
		const id = /** @type {Record<string, any> | null} */ (record)?.id;
		if (typeof id === "string") cardIds.set(id, (cardIds.get(id) ?? 0) + 1);
	}
	cards.records.forEach((record, index) => {
		if (cards.failures.has(index)) return;
		const card = /** @type {Record<string, any>} */ (record);
		if (!card.id.trim() || cardIds.get(card.id) > 1) {
			cards.failures.set(index, "id: blank or duplicate card identity");
			return;
		}
		if (
			card.rests_on.some((pointer) => !pointer.trim()) ||
			new Set(card.rests_on).size !== card.rests_on.length
		) {
			cards.failures.set(
				index,
				"rests_on: blank or duplicate evidence pointer",
			);
			return;
		}
		try {
			requireValidChoiceIds(card);
			requireWrongChoices(card, wrongChoiceCount);
			if (
				[...card.right, ...card.wrong].some(
					(id) =>
						!Object.hasOwn(card.choiceLabels, id) ||
						typeof card.choiceLabels[id] !== "string" ||
						!card.choiceLabels[id].trim(),
				)
			)
				throw new Error("choiceLabels: missing or blank choice text");
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			cards.failures.set(index, error.message);
		}
	});
	checkPageServices(pages, cards);
	const {
		lists: [areas],
	} = checkFile("deck/areas", [""]);
	const {
		lists: [places],
	} = checkFile("deck/places", [""]);
	const {
		record: reviewRecord,
		lists: [reviewPlaces],
	} = checkFile("deck/review", ["places"]);
	const {
		lists: [names],
	} = checkFile("setup/names", [""]);
	names.records.forEach((record, index) => {
		if (names.failures.has(index)) return;
		const entry = /** @type {{name: string}} */ (record);
		if (!entry.name.trim()) names.failures.set(index, "name: blank suggestion");
	});
	const {
		lists: [asks],
	} = checkFile("setup/asks", [""]);
	const { record: bookRecord } = checkFile("rules/book", []);
	// Identities are unique across the lists selected together: a page, a card and a place carry their kind.
	const [
		heldPages,
		heldCards,
		heldAreas,
		heldPlaces,
		heldReviewPlaces,
		heldNames,
		heldAsks,
	] = selectHeldLists(
		[
			{ ...pages, identify: (page) => `page ${page.id}` },
			{
				...cards,
				identify: (card) => `card ${card.id}`,
				references: (card) => [`page ${card.id}`, card.area],
			},
			{
				...areas,
				identify: (area) => area.id,
			},
			{
				...places,
				identify: (place) => `place ${place.suit}${place.rank}`,
				references: listFirstCard,
			},
			{
				...reviewPlaces,
				identify: (place) => `review place ${place.suit}${place.rank}`,
				references: listFirstCard,
			},
			{ ...names, identify: (entry) => `name ${entry.name}` },
			{ ...asks, identify: (ask) => `ask ${ask.kind}` },
		],
		{ report },
	);
	for (const record of heldPages.kept) {
		const page = /** @type {Record<string, any>} */ (record);
		if (!page.service.name.trim())
			report.leftOut.push({
				file: "deck/pages.json.service.name",
				id: page.id,
				error: "Blank service name; name-bearing display left out",
			});
		for (const [field, value] of [
			["prompt.ask", page.prompt.ask],
			["prompt.clue", page.prompt.clue],
			["explanation", page.explanation],
		])
			if (typeof value === "string" && !value.trim())
				report.leftOut.push({
					file: `deck/pages.json.${field}`,
					id: page.id,
					error: "Blank text; display left out",
				});
	}
	const keptCards = new Set(
		heldCards.kept.map(
			(record) => /** @type {Record<string, any>} */ (record).id,
		),
	);
	const keptAreas = heldAreas.kept.map((record) => {
		const area = /** @type {Record<string, any>} */ (record);
		if (!area.name.trim())
			report.leftOut.push({
				file: "deck/areas.json.name",
				id: area.id,
				error: "Blank area name; label left out",
			});
		return {
			...area,
			cards: area.cards.filter((/** @type {string} */ id) => {
				if (keptCards.has(id)) return true;
				report.leftOut.push({
					file: "deck/areas.json.cards",
					id: area.id,
					followed: [`card ${id}`],
				});
				return false;
			}),
		};
	});
	return {
		pages: /** @type {Record<string, any>[]} */ (heldPages.kept),
		cards: /** @type {Record<string, any>[]} */ (heldCards.kept),
		areas: keptAreas,
		places: /** @type {Record<string, any>[]} */ (heldPlaces.kept),
		review: { ...reviewRecord, places: heldReviewPlaces.kept },
		names: /** @type {Record<string, any>[]} */ (heldNames.kept),
		asks: /** @type {Record<string, any>[]} */ (heldAsks.kept),
		book: bookRecord,
	};
};
