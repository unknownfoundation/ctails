// Which of Forest's records refer to which: a card to its page and its area, an area to its cards, a place of the deck to the card it begins with. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";

/** @typedef {import("../../../shared/build/select-held-records.mjs").LeftOutReport} LeftOutReport */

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
 * @param {LeftOutReport} [input.report] where what is left out is kept
 * @returns {HeldForestRecords}
 */
export const selectHeldForestRecords = ({ readRecord, readSchema, report }) => {
	/** @param {string} name @param {string[]} listPaths */
	const checkFile = (name, listPaths) =>
		checkRecordLists({
			file: `${name}.json`,
			schema: readSchema(`schemas/${name}.schema`),
			value: readRecord(name),
			listPaths,
		});
	const [pages] = checkFile("deck/pages", [""]);
	const [cards] = checkFile("deck/cards", [""]);
	const [areas] = checkFile("deck/areas", [""]);
	const [places] = checkFile("deck/places", [""]);
	const reviewRecord = readRecord("deck/review");
	const [reviewPlaces] = checkRecordLists({
		file: "deck/review.json",
		schema: readSchema("schemas/deck/review.schema"),
		value: reviewRecord,
		listPaths: ["places"],
	});
	const [names] = checkFile("setup/names", [""]);
	const [asks] = checkFile("setup/asks", [""]);
	const bookRecord = readRecord("rules/book");
	checkRecordLists({
		file: "rules/book.json",
		schema: readSchema("schemas/rules/book.schema"),
		value: bookRecord,
		listPaths: [],
	});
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
				references: (area) =>
					area.cards.map((/** @type {string} */ id) => `card ${id}`),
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
	return {
		pages: /** @type {Record<string, any>[]} */ (heldPages.kept),
		cards: /** @type {Record<string, any>[]} */ (heldCards.kept),
		areas: /** @type {Record<string, any>[]} */ (heldAreas.kept),
		places: /** @type {Record<string, any>[]} */ (heldPlaces.kept),
		review: { ...reviewRecord, places: heldReviewPlaces.kept },
		names: /** @type {Record<string, any>[]} */ (heldNames.kept),
		asks: /** @type {Record<string, any>[]} */ (heldAsks.kept),
		book: bookRecord,
	};
};
