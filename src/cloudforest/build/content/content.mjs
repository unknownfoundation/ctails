// Forest's prepared deck, rule inputs and written review records.

import {
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../shared/build/source-record.mjs";
import { createHash } from "node:crypto";
import { listProductsInBarOrder } from "../../../shared/build/places.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { REVIEW_CASES_FILE } from "../../../shared/build/review-addresses.mjs";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { buildLeftOutReport } from "../../../shared/build/left-out-report.mjs";
import { selectHeldFile } from "../../../shared/build/select-held-records.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import awsIconFiles from "../../../shared/config/aws-icon-files.mjs";
import { HOME_PAGE } from "../../consts/resource-addresses.mjs";
import { buildRankFactsFromBands } from "../../engine/card-facts.mjs";
import { buildFrozenRecord } from "../../engine/frozen-record.mjs";
import { HOME_ADDRESS, PRODUCT_ID, REPOSITORY_ROOT } from "../paths.mjs";
import { readOwlVariants } from "./locales.mjs";
import { readForestPageRegistry } from "./page-addresses.mjs";
import { config, deck, readPageSettings } from "./page-settings.mjs";
import { selectHeldForestRecords } from "./select-held-forest-records.mjs";

const whitespacePattern = /\s+/;

const leftOutReport = buildLeftOutReport(PRODUCT_ID);

let exportedRuleBook,
	aboutCredits,
	services,
	cards,
	animals,
	players,
	typing,
	configuredSeats,
	ruleSections,
	findPlayer,
	findTableCard,
	prints,
	rankFactsByRank;

// a card whole: its own facts, its rank's creature and band, its service
const buildAssembledCard = (card) => {
	let rankFacts = rankFactsByRank.get(card.rank);
	if (!rankFacts) {
		writeBuildProblem(`no rank ${card.rank}`);
		rankFacts = {};
	}
	return {
		...card,
		...rankFacts,
		print: prints.get(card.rank),
	};
};

const findSeatedPlayer = (i) => findPlayer(configuredSeats[i].player);

const readRecord = (name, schemaName) => {
	const sources = buildSourceFileReader(REPOSITORY_ROOT);
	const path = resolveProductRecordPath(PRODUCT_ID, `${name}.json`, {
		exists: sources.exists,
		schemaName,
	});
	return readProductRecordValue(sources.read(path, "utf8"), path);
};

const readData = (name) => readRecord(name);
const readDataSchema = (name) => readRecord(name, name);

const buildIdLookup = (list, what) => {
	const recordsById = new Map(list.map((record) => [record.id, record]));
	return (id) => {
		const record = recordsById.get(id);
		if (record) return record;
		writeBuildProblem(`no ${what} ${id}`);
	};
};

// A file the page reads whole: each record of its lists is checked against its schema, and one that fails is left out and named.
const readHeldData = (name, lists, read = readData) => {
	return selectHeldFile({
		file: `${name}.json`,
		ignore: ["$comment"],
		report: leftOutReport,
		schema: readDataSchema(name),
		value: read(name),
		lists,
	});
};

// The game hashes the records it deals and the rules it reads. Unrelated site changes keep its saves playable.
const calculateGameFingerprint = (records) => {
	const hash = createHash("sha256");
	for (const [name, record] of records)
		hash.update(`${name}\n${JSON.stringify(record)}\n`);
	return hash.digest("hex");
};

const buildDealtCards = (records, pages) => {
	return buildFrozenRecord(
		records.map((card) => {
			const service = pages[card.id].service;
			return service.icon ? { ...card, hasServiceIcon: true } : card;
		}),
	);
};

const buildAreaDecks = (areas, sectionCards) => {
	const byCard = new Map(sectionCards.map((card) => [card.id, card]));
	return areas
		.filter((area) => area.cards.length)
		.map(({ id, cards: ids }) => ({
			id,
			cards: ids.map((key) => byCard.get(key)),
		}));
};

const requireValidNameSuggestions = (nameSuggestions) => {
	const names = Object.freeze(nameSuggestions.map(({ name }) => name));
	const {
		minimumSuggestions,
		maximumSuggestions,
		maximumWords,
		maximumCharacters,
	} = config.seatNames;
	if (
		names.length < minimumSuggestions ||
		names.length > maximumSuggestions ||
		new Set(names).size !== names.length ||
		nameSuggestions.some(
			({ sourceIndex }, index) =>
				!Number.isSafeInteger(sourceIndex) ||
				sourceIndex < 0 ||
				(index > 0 && sourceIndex <= nameSuggestions[index - 1].sourceIndex),
		) ||
		names.some(
			(name) =>
				!name ||
				name.trim() !== name ||
				[...name].length > maximumCharacters ||
				name.split(whitespacePattern).length > maximumWords,
		)
	) {
		throw new Error(
			"setup/names.json: name suggestions exceed configured limits",
		);
	}
	return names;
};

const readHeldReviewData = (name, lists) =>
	readHeldData(`review/${name}`, lists);

export const applyLeftOutCard = (entry) => leftOutReport.leftOut.push(entry);

const buildDeckPageIndex = (records) => {
	const pages = Object.create(null);
	for (const { id, ...page } of records) {
		if (
			page.service.icon !== null &&
			!Object.hasOwn(awsIconFiles.files, page.service.icon)
		) {
			applyLeftOutCard({
				file: "deck/pages.json.service.icon",
				id,
				followed: [`AWS icon ${page.service.icon}`],
			});
			page.service = { ...page.service, icon: null };
		}
		for (const field of [
			"prompt",
			"answer",
			"wrong_choices",
			"quote",
			"rests_on",
			"thread",
		])
			buildFrozenRecord(page[field]);
		pages[id] = page;
	}
	return pages;
};

export const readPageContent = () => {
	if (rankFactsByRank) return;
	readPageSettings();
	exportedRuleBook = readData("rules/book");
	aboutCredits = readHeldData("about/credits", { assets: ({ id }) => id });
	services = readHeldReviewData("services", { "": ({ id }) => id });
	cards = readHeldReviewData("cards", {
		sheet: ({ suit, rank }) => suit + rank,
		table: ({ id }) => id,
	});
	readHeldReviewData("questions", { "": ({ id }) => id });
	({ animals, players, typing } = readHeldReviewData("players", {
		players: ({ id }) => id,
	}));
	configuredSeats = readHeldReviewData("seats", { "": ({ at }) => at });
	readOwlVariants(config.owl.minimumVariants);
	ruleSections = readHeldData("content/rule-sections", {}, readData);

	findPlayer = buildIdLookup(players, "player");
	findTableCard = buildIdLookup(cards.table, "card");
	prints = new Map(deck.ranks.map(({ rank, print }) => [rank, print]));
	rankFactsByRank = buildRankFactsFromBands(exportedRuleBook.rank_bands, deck);
};

export const resolvePlayerWordKey = (playerRecord) =>
	`review.players.${players.indexOf(playerRecord)}`;

export const readReviewCases = (readExported = readData) => {
	const catalogue = readExported("content/review/cases");
	const schema = readDataSchema("content/review/cases");
	const findings = checkRecord(schema, catalogue, {
		root: "review/cases.json",
		ignore: ["$comment"],
	});
	if (findings.length) throw new Error(findings.join("\n"));
	const { states } = readForestPageRegistry();
	const registered = new Set([
		REVIEW_CASES_FILE,
		...states
			.filter((row) => row.page === HOME_ADDRESS)
			.map((row) => row.state),
	]);
	const productHomes = new Set(
		listProductsInBarOrder().map((product) => `../${product}/index.html`),
	);
	const ids = new Map();
	for (const row of catalogue.cases)
		ids.set(row.id, (ids.get(row.id) ?? 0) + 1);
	const held = catalogue.cases.filter((row) => {
		const blank = ["id", "title", "group", "verdict"].find(
			(field) => !row[field].trim(),
		);
		let error;
		if (blank) error = `${blank}: blank review text`;
		else if (ids.get(row.id) > 1) error = "id: duplicate review case";
		else if (
			!(registered.has(row.state) || productHomes.has(row.state.split("?")[0]))
		)
			error = `state: no registered state ${row.state}`;
		if (!error) return true;
		applyLeftOutCard({
			file: "content/review/cases.json.cases",
			id: row.id,
			error,
		});
		return false;
	});
	const sections = [...new Set(held.map((row) => row.group))].map((group) => ({
		title: group,
		cases: held
			.filter((row) => row.group === group)
			.map((row) => ({
				...row,
				address: row.state.startsWith("?") ? HOME_PAGE + row.state : row.state,
				isOutside: !row.state.startsWith("?"),
			})),
	}));
	return { title: catalogue.title, sections, ends: catalogue.ends };
};

// Forest stores the deal order and catalogue order separately. Parts share the dealt cards.
export const readForest = (
	readExported = (name) =>
		name === "rules/book" ? structuredClone(exportedRuleBook) : readData(name),
) => {
	readPageContent();
	// A record that fails its schema, and every record that refers to one left out, is left out and named; the deck is dealt from what holds.
	const held = selectHeldForestRecords({
		readRecord: readExported,
		readSchema: readDataSchema,
		wrongChoiceCount: config.wrongChoiceCount,
		report: leftOutReport,
	});
	const pages = buildDeckPageIndex(held.pages);
	const dealtCards = buildDealtCards(held.cards, pages);
	const parts = buildAreaDecks(held.areas, dealtCards);
	const nameSuggestions = buildFrozenRecord(held.names);
	const names = requireValidNameSuggestions(nameSuggestions);
	const asks = buildFrozenRecord(held.asks);
	const fingerprint = calculateGameFingerprint([
		["deck/pages", held.pages],
		["deck/cards", held.cards],
		["deck/areas", held.areas],
		// The fingerprint key stays stable when its record moves.
		["setup/names", held.names],
		["deck/places", held.places],
		["deck/review", held.review],
		["setup/asks", held.asks],
		["rules/book", held.book],
	]);
	return {
		fingerprint,
		parts,
		cards: dealtCards,
		pages,
		areaNames: Object.fromEntries(held.areas.map(({ id, name }) => [id, name])),
		places: held.places,
		review: held.review,
		names,
		nameSuggestions,
		nameLimit: config.seatNames.maximumCharacters,
		asks,
		rules: buildFrozenRecord({ ...held.book, fingerprint }),
	};
};

export {
	aboutCredits,
	animals,
	buildAssembledCard,
	cards,
	configuredSeats,
	findPlayer,
	findSeatedPlayer,
	findTableCard,
	rankFactsByRank,
	ruleSections,
	services,
	typing,
};
