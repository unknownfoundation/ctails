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

const SERVICE_NOUN = "service";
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
	fieldOrder = readData("display/fields");
	exportedRuleBook = readData("rules/book");
	const read = (name) => readOrderedRecord("review/" + name);
	aboutCredits = readOrderedRecord("about/credits");
	services = read("services");
	cards = read("cards");
	// The review record still needs its declared display-field order checked.
	read("questions");
	({ animals, players, typing } = read("players"));
	configuredSeats = read("seats");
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
	ruleSections = JSON.parse(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(
				REPOSITORY_ROOT,
				readDataFolder(),
				"cloudforest/content",
				"rule-sections.json",
			),
			"utf8",
		),
	);

	findService = buildIdLookup(services, SERVICE_NOUN);
	findPlayer = buildIdLookup(players, "player");
	findTableCard = buildIdLookup(cards.table, "card");
	prints = new Map(deck.ranks.map(({ rank, print }) => [rank, print]));
	rankFactsByRank = buildRankFactsFromBands(exportedRuleBook.rank_bands, deck);
}

export const formatShortServiceName = (name) =>
	name.replace(/^(?:Amazon|AWS) /, "");

export const resolvePlayerWordKey = (playerRecord) =>
	"review.players." + players.indexOf(playerRecord);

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
		listProductsInBarOrder().map((product) => "../" + product + "/index.html"),
	);
	const ids = new Set();
	for (const row of catalogue.cases) {
		if (
			ids.has(row.id) ||
			(!registered.has(row.state) && !productHomes.has(row.state.split("?")[0]))
		) {
			throw new Error("Invalid Forest review case " + row.id);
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
	const gameRecords = [];
	const readRecord = (name) => {
		const record = readExported(name);
		gameRecords.push([name, structuredClone(record)]);
		return record;
	};
	const pages = buildDeckPageIndex(readRecord("deck/pages"));
	const cards = buildDealtCards(readRecord("deck/cards"), pages);
	const areas = readRecord("deck/areas");
	const parts = buildAreaDecks(areas, cards);
	const nameSuggestions = buildFrozenRecord(readRecord("setup/names"));
	const names = requireValidNameSuggestions(nameSuggestions);
	const places = readRecord("deck/places"),
		review = readRecord("deck/review");
	const asks = buildFrozenRecord(readRecord("setup/asks")),
		book = readRecord("rules/book");
	const fingerprint = calculateGameFingerprint(gameRecords);
	return {
		fingerprint,
		parts,
		cards,
		pages,
		areaNames: Object.fromEntries(areas.map(({ id, name }) => [id, name])),
		places,
		review,
		names,
		nameSuggestions,
		nameLimit: config.seatNames.maximumCharacters,
		asks,
		rules: buildFrozenRecord({ ...book, fingerprint }),
	};
}

const readData = (name) =>
	JSON.parse(
		buildSourceFileReader(REPOSITORY_ROOT).read(
			join(REPOSITORY_ROOT, readDataFolder(), "cloudforest", name + ".json"),
			"utf8",
		),
	);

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
				return Object.entries(buildOwlVariants(value, minimum, path + "."));
			if (
				value.length < minimum ||
				new Set(value).size !== value.length ||
				value.some((line) => typeof line !== "string" || !line.trim())
			)
				throw new Error("locales/owl.mjs: " + path);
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
			.reduce((record, key) => record[key], value);
		const key = path.at(-1);
		const record = parent[key];
		if (
			new Set(fields).size !== Object.keys(record).length ||
			fields.some((field) => !Object.hasOwn(record, field))
		) {
			throw new Error(
				"Invalid Forest display order for " + name + "#" + path.join("."),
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
		hash.update(name + "\n" + JSON.stringify(record) + "\n");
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
				throw new Error("deck/pages.json: service differs for card " + card.id);
			return service.icon ? { ...card, hasServiceIcon: true } : card;
		}),
	);
}

function buildAreaDecks(areas, cards) {
	const byCard = new Map(cards.map((card) => [card.id, card]));
	return areas
		.filter((area) => area.cards.length)
		.map(({ id, cards: ids }) => ({
			id,
			cards: ids.map((key) => {
				if (!byCard.has(key))
					throw new Error("Missing Forest card " + key + " in area " + id);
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
				name.split(/\s+/).length > maximumWords,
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
