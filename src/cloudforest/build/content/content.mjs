// Forest's prepared deck, rule inputs and written review records.
import { readDataFolder } from "../../../shared/build/places.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { listProductsInBarOrder } from "../../../shared/build/places.mjs";
import { REVIEW_CASES_FILE } from "../../../shared/build/review-addresses.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { readPageRegistry } from "../../../shared/build/read-page-registry.mjs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { checkRecord } from "../../../shared/build/schema.mjs";
import { config, deck, startPageSettings } from "./page-settings.mjs";
import { buildRankFactsFromBands } from "../../engine/deck/deck-vocabulary.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import {
	buildLeftOutReport,
	selectHeldFile,
} from "../../../shared/build/select-held-records.mjs";
import { selectHeldForestRecords } from "./select-held-forest-records.mjs";

const serviceNamePrefixPattern = /^(?:Amazon|AWS) /;
const whitespacePattern = /\s+/;

const SERVICE_NOUN = "service";
export const leftOutReport = buildLeftOutReport("cloudforest");
let fieldOrder,
	exportedRuleBook,
	aboutCredits,
	services,
	cards,
	animals,
	players,
	typing,
	configuredSeats,
	owlBoardLines,
	owlVariants,
	ruleSections,
	findService,
	findPlayer,
	findTableCard,
	prints,
	rankFactsByRank;

export function startPageContent() {
	if (rankFactsByRank) return;
	startPageSettings();
	// The display order reads first: it orders the records the others hold.
	fieldOrder = readHeldData(
		"display/fields",
		{ "": ({ file, path }) => `${file}#${path.join(".")}` },
		readData,
	);
	exportedRuleBook = readData("rules/book");
	const read = (name, lists) => readHeldData(`review/${name}`, lists);
	aboutCredits = readHeldData("about/credits", { assets: ({ id }) => id });
	services = read("services", { "": ({ id }) => id });
	cards = read("cards", {
		sheet: ({ suit, rank }) => suit + rank,
		table: ({ id }) => id,
	});
	// The review record still needs its declared display-field order checked.
	read("questions", { "": ({ id }) => id });
	({ animals, players, typing } = read("players", {
		players: ({ id }) => id,
	}));
	configuredSeats = read("seats", { "": ({ at }) => at });
	const owlLocale = readSourceRecord(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(siteSourceFolder, "locales", "owl.mjs"),
			"utf8",
		),
	);
	const {
		table: tableLines,
		pause: pauseLines,
		detail,
		receipt,
		...gameLines
	} = owlLocale;
	owlBoardLines = Object.freeze(
		buildOwlVariants({ table: tableLines, pause: pauseLines }, 1),
	);
	owlVariants = Object.freeze(
		buildOwlVariants(gameLines, config.owl.minimumVariants),
	);
	ruleSections = readHeldData("content/rule-sections", {}, readData);

	findService = buildIdLookup(services, SERVICE_NOUN);
	findPlayer = buildIdLookup(players, "player");
	findTableCard = buildIdLookup(cards.table, "card");
	prints = new Map(deck.ranks.map(({ rank, print }) => [rank, print]));
	rankFactsByRank = buildRankFactsFromBands(exportedRuleBook.rank_bands, deck);
}

export const formatShortServiceName = (name) =>
	name.replace(serviceNamePrefixPattern, "");

export const resolvePlayerWordKey = (playerRecord) =>
	`review.players.${players.indexOf(playerRecord)}`;

export function readReviewCases() {
	const catalogue = JSON.parse(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(
				REPOSITORY_ROOT,
				readDataFolder(),
				"cloudforest/content/review/cases.json",
			),
			"utf8",
		),
	);
	const schema = JSON.parse(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(
				REPOSITORY_ROOT,
				readDataFolder(),
				"cloudforest/content/review/cases.schema.json",
			),
			"utf8",
		),
	);
	const findings = checkRecord(schema, catalogue, {
		root: "review/cases.json",
		ignore: ["$comment"],
	});
	if (findings.length) throw new Error(findings.join("\n"));
	const { states } = readPageRegistry(
		join(siteSourceFolder, "page-registry.mjs"),
		buildSourceFileReader(REPOSITORY_ROOT).read,
	);
	const registered = new Set([
		REVIEW_CASES_FILE,
		...states
			.filter((row) => row.page === "cloudforest/index.html")
			.map((row) => row.state),
	]);
	const productHomes = new Set(
		listProductsInBarOrder().map((product) => `../${product}/index.html`),
	);
	const ids = new Set();
	for (const row of catalogue.cases) {
		if (
			ids.has(row.id) ||
			!(registered.has(row.state) || productHomes.has(row.state.split("?")[0]))
		) {
			throw new Error(`Invalid Forest review case ${row.id}`);
		}
		ids.add(row.id);
	}
	return catalogue;
}

// a card of a hand by the hook it is played by (its data-card)
const findPlayedCard = (play) => {
	let held = configuredSeats
		.flatMap((seat) => seat.hand)
		.find((heldCard) => heldCard.play === play);
	if (!held) {
		writeBuildProblem(`no card played as ${play}`);
		held = {};
	}
	return held.card;
};
// the seat after the one in turn: the one a played card asks
const findAskedSeat = () => configuredSeats[1];

// a card whole: its own facts, its rank's creature and band, its service
function buildAssembledCard(card) {
	let rankFacts = rankFactsByRank.get(card.rank);
	if (!rankFacts) {
		writeBuildProblem(`no rank ${card.rank}`);
		rankFacts = {};
	}
	return {
		...card,
		...rankFacts,
		print: prints.get(card.rank),
		svc: findService(card.service) ?? {},
	};
}

const findSeatedPlayer = (i) => findPlayer(configuredSeats[i].player);

// Forest stores the deal order and catalogue order separately. Parts share the dealt cards.
export function readForest(readExported = readOrderedRecord) {
	startPageContent();
	// A record that fails its schema, and every record that refers to one left out, is left out and named; the deck is dealt from what holds.
	const held = selectHeldForestRecords({
		readRecord: readExported,
		readSchema: readData,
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
}

const readData = (name) =>
	JSON.parse(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(REPOSITORY_ROOT, readDataFolder(), "cloudforest", `${name}.json`),
			"utf8",
		),
	);

// A file the page reads whole: each record of its lists is checked against its schema, and one that fails is left out and named.
function readHeldData(name, lists, read = readOrderedRecord) {
	return selectHeldFile({
		file: `${name}.json`,
		ignore: ["$comment"],
		report: leftOutReport,
		schema: readData(
			name.startsWith("content/") ? `${name}.schema` : `schemas/${name}.schema`,
		),
		value: read(name),
		lists,
	});
}

const buildIdLookup = (list, what) => {
	const recordsById = new Map(list.map((record) => [record.id, record]));
	return (id) => {
		const record = recordsById.get(id);
		if (record) return record;
		writeBuildProblem(`no ${what} ${id}`);
	};
};

function buildOwlVariants(record, minimum, prefix = "") {
	return Object.fromEntries(
		Object.entries(record).flatMap(([key, value]) => {
			const path = prefix + key;
			if (!Array.isArray(value))
				return Object.entries(buildOwlVariants(value, minimum, `${path}.`));
			if (
				value.length < minimum ||
				new Set(value).size !== value.length ||
				value.some((line) => typeof line !== "string" || !line.trim())
			)
				throw new Error(`locales/owl.mjs: ${path}`);
			return [[path, Object.freeze(value)]];
		}),
	);
}

function readOrderedRecord(name) {
	const value =
		name === "rules/book" ? structuredClone(exportedRuleBook) : readData(name);
	for (const { file, path, fields } of fieldOrder) {
		if (file !== name) continue;
		const parent = path
			.slice(0, -1)
			.reduce((currentRecord, fieldKey) => currentRecord[fieldKey], value);
		const key = path.at(-1);
		const record = parent[key];
		if (
			new Set(fields).size !== Object.keys(record).length ||
			fields.some((field) => !Object.hasOwn(record, field))
		) {
			throw new Error(
				`Invalid Forest display order for ${name}#${path.join(".")}`,
			);
		}
		parent[key] = Object.fromEntries(
			fields.map((field) => [field, record[field]]),
		);
	}
	return value;
}

export function buildFrozenRecord(value) {
	if (value && typeof value === "object") {
		for (const child of Object.values(value)) buildFrozenRecord(child);
		Object.freeze(value);
	}
	return value;
}

// A saved game is refused when its fingerprint differs. The export's own fingerprint moves with every site's data, so
// a save carries one made of the records the game itself reads: an update that leaves them alone keeps every save.
function calculateGameFingerprint(records) {
	const hash = createHash("sha256");
	for (const [name, record] of records)
		hash.update(`${name}\n${JSON.stringify(record)}\n`);
	return hash.digest("hex");
}

function buildDeckPageIndex(records) {
	const pages = Object.create(null);
	for (const { id, ...page } of records) {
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
}

function buildDealtCards(records, pages) {
	return buildFrozenRecord(
		records.map((card) => {
			const service = pages[card.id]?.service;
			if (service?.id !== card.service)
				throw new Error(`deck/pages.json: service differs for card ${card.id}`);
			return service.icon ? { ...card, hasServiceIcon: true } : card;
		}),
	);
}

function buildAreaDecks(areas, sectionCards) {
	const byCard = new Map(sectionCards.map((card) => [card.id, card]));
	return areas
		.filter((area) => area.cards.length)
		.map(({ id, cards: ids }) => ({
			id,
			cards: ids.map((key) => {
				if (!byCard.has(key))
					throw new Error(`Missing Forest card ${key} in area ${id}`);
				return byCard.get(key);
			}),
		}));
}

function requireValidNameSuggestions(nameSuggestions) {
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
}

export {
	aboutCredits,
	owlBoardLines,
	owlVariants,
	rankFactsByRank,
	cards,
	animals,
	typing,
	configuredSeats,
	services,
	ruleSections,
	findSeatedPlayer,
	findPlayer,
	findTableCard,
	buildAssembledCard,
	findPlayedCard,
	findAskedSeat,
};
