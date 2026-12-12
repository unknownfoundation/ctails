// Reconcile every dealt face with its page, deck indexes and rule projection.
import {
	RANKS,
	SUITS,
	buildRankFactsFromBands as ranksFromBands,
} from "../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";
import { checkThread } from "./evidence.mjs";
import { checkForestReview } from "./forest-review.mjs";
import { isObject } from "./relations.mjs";

const PRODUCT = "cloudforest";

// The converted game identities must agree with the site catalogue.
function checkRules(reader, config) {
	const file = "rules/book.json";
	const rules = reader.record(PRODUCT, file);
	if (!rules) return;
	const { equal, expect, index } = reader.judge(PRODUCT, file);
	const games = index(rules.games, (row) => row.game, "$.games", "game");
	if (config)
		equal(
			[...games.keys()],
			config.games.map((game) => (game === "flash" ? "flash-cards" : game)),
			"$.games",
			"rule games must match the configured game identities",
		);
	const sets = reader.record(PRODUCT, "closed-sets.json");
	if (sets) {
		const { equal: equalSet } = reader.judge(PRODUCT, "closed-sets.json");
		const gameSet = sets.findIndex(
			(row) => row.schema === "rules" && row.field === "games[].game",
		);
		equalSet(
			sets[gameSet],
			{
				product: PRODUCT,
				schema: "rules",
				field: "games[].game",
				alternative: null,
				nullable: false,
				values: [...games.keys()],
			},
			gameSet < 0 ? "$" : "$[" + gameSet + "]",
			"game set must match the ordered rule games",
		);
	}
	try {
		return ranksFromBands(rules.rank_bands);
	} catch (error) {
		expect(false, "$.rank_bands", error.message);
		return undefined;
	}
}

function expectedPlaces(cards, ranks, areaOrder) {
	const priority = new Map(areaOrder.map((area, i) => [area, i]));
	const byPlace = new Map();
	const ordered = cards.toSorted(
		(a, b) =>
			(priority.get(a.area) ?? areaOrder.length) -
			(priority.get(b.area) ?? areaOrder.length),
	);
	for (const card of ordered) {
		const key = card.suit + "/" + card.rank;
		const place = byPlace.get(key);
		if (place) place.count++;
		else byPlace.set(key, { count: 1, first: card.id });
	}
	return SUITS.flatMap((suit) =>
		RANKS.map((rank) => ({
			suit,
			rank,
			creature: ranks.get(rank).creature,
			...(byPlace.get(suit + "/" + rank) ?? { count: 0, first: null }),
		})),
	);
}

function checkPlaces(reader, file, places, expected, path) {
	const { equal } = reader.judge(PRODUCT, file);
	equal(
		places.length,
		expected.length,
		path,
		"must list every suit and rank combination once",
	);
	for (const [i, place] of places.entries()) {
		if (i >= expected.length) break;
		for (const field of Object.keys(expected[i]))
			equal(
				place[field],
				expected[i][field],
				path + "[" + i + "]." + field,
				"deck place " +
					expected[i].suit +
					"/" +
					expected[i].rank +
					" must match its dealt cards",
			);
	}
}

function checkDeckIndex(reader, soup, cards, ranks, config) {
	const areaFile = "deck/areas.json";
	const areas = reader.record(PRODUCT, areaFile);
	const places = reader.record(PRODUCT, "deck/places.json");
	const review = reader.record(PRODUCT, "deck/review.json");
	if (areas) {
		const { equal, expect, index } = reader.judge(PRODUCT, areaFile);
		const byArea = index(areas);
		if (soup.index)
			equal(
				[...byArea.keys()],
				soup.areaIds,
				"$",
				"deck areas must match Soup’s indexed order and membership",
			);
		for (const [i, row] of areas.entries()) {
			const path = "$[" + i + "]";
			const area = soup.areas.get(row.id);
			if (area)
				equal(
					row.name,
					area.name.text,
					path + ".name",
					"deck area name must agree with Soup",
				);
			equal(
				row.cards,
				cards.filter((card) => card.area === row.id).map((card) => card.id),
				path + ".cards",
				"must list the dealt card IDs in their owning area and deal order",
			);
		}
		for (const card of cards)
			expect(
				byArea.has(card.area),
				"$",
				"deck does not index owning area " + card.area + " for " + card.id,
			);
	}
	if (places && ranks && areas) {
		checkPlaces(
			reader,
			"deck/places.json",
			places,
			expectedPlaces(
				cards,
				ranks,
				areas.map((area) => area.id),
			),
			"$",
		);
	}
	if (review && config) {
		const chosen = cards.filter((card) => card.area === config.deckReview.area);
		const { equal } = reader.judge(PRODUCT, "deck/review.json");
		equal(
			review.count,
			chosen.length,
			"$.count",
			"review count must be the number of dealt cards in " +
				config.deckReview.area,
		);
		if (ranks)
			checkPlaces(
				reader,
				"deck/review.json",
				review.places,
				expectedPlaces(chosen, ranks, []),
				"$.places",
			);
	}
}

function checkChoices(card, page, judge, path) {
	const { equal, expect, index } = judge;
	const { choiceVersion: version, right, wrong, choiceLabels: labels } = card;
	const at = path + ".choiceVersion";
	expect(version === 1 || version === 2, at, "choice version must be 1 or 2");
	if (version === 1)
		expect(
			right.length === 1,
			path + ".right",
			"version 1 needs exactly one right choice",
		);
	if (version === 2)
		expect(
			right.length > 0,
			path + ".right",
			"version 2 needs at least one right choice",
		);
	expect(
		wrong.length >= 2,
		path + ".wrong",
		"each card needs at least two wrong choices",
	);
	const choices = [...right, ...wrong];
	index(choices, (id) => id, path + ".right/wrong", "");
	equal(
		Object.keys(labels).sort(),
		[...choices].sort(),
		path + ".choiceLabels",
		"label keys must match the right and wrong choice IDs",
	);
	for (const id of choices)
		expect(
			id && typeof labels[id] === "string" && labels[id].length > 0,
			path + ".choiceLabels",
			"choice " + id + " must have a nonempty string label",
		);
	if (!page || version !== 1) return;
	equal(
		labels[right[0]],
		page.answer.text,
		path + ".choiceLabels",
		"answer must match the card page",
	);
	equal(
		wrong.length,
		page.wrong_choices.length,
		path + ".wrong",
		"wrong choice count must match the card page",
	);
	for (const [i, choice] of page.wrong_choices.entries()) {
		equal(
			labels[wrong[i]],
			choice.text,
			path + ".choiceLabels",
			"wrong choice " + wrong[i] + " must match its card page",
		);
	}
}

function checkDeckPages(reader, soup, cards) {
	const file = "deck/pages.json";
	const pages = reader.record(PRODUCT, file);
	if (!pages) return undefined;
	const judge = reader.judge(PRODUCT, file);
	const { equal, expect, index, icon } = judge;
	const byId = index(pages);
	if (cards)
		equal(
			[...byId.keys()].sort(),
			[...cards.keys()].sort(),
			"$",
			"page IDs must match all dealt card IDs",
		);
	for (const [i, page] of pages.entries()) {
		const path = "$[" + i + "]";
		const card = cards?.get(page.id);
		const entry = card && soup.card(card.area, card.service);
		if (card) {
			equal(
				page.service.id,
				card.service,
				path + ".service.id",
				"page must name its dealt card’s service",
			);
			equal(
				page.rests_on,
				card.rests_on,
				path + ".rests_on",
				"page evidence must match its dealt card",
			);
			equal(
				page.prompt.clue !== null,
				card.hasClue,
				path + ".prompt.clue",
				"clue presence must match its dealt card",
			);
		}
		if (entry) {
			equal(
				page.service.name,
				entry.card.name.text,
				path + ".service.name",
				"page name must belong to " + entry.card.id,
			);
			equal(
				page.service.short_name,
				entry.card.shortName?.text ?? null,
				path + ".service.short_name",
				"short name must belong to " + entry.card.id,
			);
			equal(
				page.service.icon,
				entry.card.icon,
				path + ".service.icon",
				"artwork must belong to " + entry.card.id,
			);
			if (page.quote) {
				const quote = entry.quotes.get(page.quote.id);
				expect(
					quote,
					path + ".quote.id",
					"must name a quote of " + entry.card.id,
				);
				if (quote) {
					equal(
						page.quote.text,
						quote.text,
						path + ".quote.text",
						"must match the service quote",
					);
					const href =
						page.quote.page_address +
						(page.quote.section_id === null ? "" : "#" + page.quote.section_id);
					equal(
						href,
						quote.href,
						path + ".quote.page_address",
						"must match the cited quote address",
					);
				}
			}
		}
		icon(page.service.icon, path + ".service.icon");
		checkThread(judge, soup, page, path);
		expect(
			page.quote?.page_address ||
				page.thread.some((line) => line.pages.some(Boolean)),
			path + ".thread",
			"must supply an AWS page when there is no selected quote",
		);
	}
	return byId;
}

function checkSetup(reader, config) {
	const askFile = "setup/asks.json";
	const asks = reader.record(PRODUCT, askFile);
	if (asks) {
		const { index, expect } = reader.judge(PRODUCT, askFile);
		index(asks, (row) => row.kind, "$", "kind");
		for (const [i, row] of asks.entries()) {
			index(row.wordings, (text) => text, "$[" + i + "].wordings", "");
			for (const [j, text] of row.wordings.entries())
				expect(
					text.trim().length > 0,
					"$[" + i + "].wordings[" + j + "]",
					"wording must hold text",
				);
		}
	}
	const file = "setup/names.json";
	const names = reader.record(PRODUCT, file);
	if (!names || !config) return;
	const { expect, index } = reader.judge(PRODUCT, file);
	const bounds = config.seatNames;
	expect(
		names.length >= bounds.minimumSuggestions &&
			names.length <= bounds.maximumSuggestions,
		"$",
		"suggestion count must be within configured bounds",
	);
	index(names, (row) => row.name, "$", "name");
	for (const [i, row] of names.entries()) {
		const path = "$[" + i + "]";
		expect(
			Number.isSafeInteger(row.sourceIndex) &&
				row.sourceIndex >= 0 &&
				(i === 0 || row.sourceIndex > names[i - 1].sourceIndex),
			path + ".sourceIndex",
			"source positions must be nonnegative and strictly increasing",
		);
		expect(
			row.name.length > 0 &&
				row.name.trim() === row.name &&
				[...row.name].length <= bounds.maximumCharacters &&
				row.name.split(/\s+/).length <= bounds.maximumWords,
			path + ".name",
			"name must be trimmed and meet configured bounds",
		);
	}
}

function checkFaceIdentity(card, entry, expect, path) {
	const [pointer, family, ...extra] = card.id.split("#");
	const [service, line, ...segments] = pointer.split("/");
	expect(
		service === card.service && family === card.family && extra.length === 0,
		path,
		"face identity must belong to its service and family",
	);
	if (!entry) return;
	const statement = segments.length === 0 && entry.lines.has(line);
	const comparison = entry.facts.has(pointer);
	// Pick-type IDs may name the part shared by the comparison cells.
	const comparedPart =
		entry.parts.has(pointer) &&
		card.rests_on.some((ref) => ref.startsWith(pointer + ":"));
	expect(
		statement || comparison || comparedPart,
		path,
		"no identity evidence in the Soup card for " + pointer,
	);
}

function checkSiteSetting(value, { expect }) {
	const games =
		Array.isArray(value?.games) &&
		value.games.every((game) => typeof game === "string" && game.length > 0);
	const deckArea = typeof value?.deckReview?.area === "string";
	const galleryArea = typeof value?.soupArea === "string";
	const bounds =
		isObject(value?.seatNames) &&
		[
			"minimumSuggestions",
			"maximumSuggestions",
			"maximumCharacters",
			"maximumWords",
		].every(
			(name) =>
				Number.isSafeInteger(value.seatNames[name]) &&
				value.seatNames[name] > 0,
		);
	expect(games, "$.games", "must list game IDs");
	expect(deckArea, "$.deckReview.area", "must name a deck review area");
	expect(galleryArea, "$.soupArea", "must name a Soup area for the gallery");
	expect(
		bounds,
		"$.seatNames",
		"must hold positive name and suggestion bounds",
	);
	return games && deckArea && galleryArea && bounds;
}

export function checkForest(reader, soup) {
	const file = "deck/cards.json";
	const cards = reader.record(PRODUCT, file);
	const config = reader.config(PRODUCT, "config/site.json", checkSiteSetting);
	const ranks = checkRules(reader, config);
	const judge = reader.judge(PRODUCT, file);
	const { expect, equal, index } = judge;
	const byId = cards && index(cards);
	const pages = checkDeckPages(reader, soup, byId);
	if (cards) {
		checkDeckIndex(reader, soup, cards, ranks, config);
		for (const [i, card] of cards.entries()) {
			const path = "$[" + i + "]";
			const entry = soup.card(card.area, card.service);
			if (soup.index)
				expect(
					entry,
					path + ".service",
					"must name a Soup card in " + card.area,
				);
			checkFaceIdentity(card, entry, expect, path + ".id");
			const rank = ranks?.get(card.rank);
			if (rank)
				for (const field of Object.keys(rank))
					equal(
						card[field],
						rank[field],
						path + "." + field,
						"field must agree with the rank band of " + card.rank,
					);
			checkChoices(card, pages?.get(card.id), judge, path);
		}
	}
	checkSetup(reader, config);
	checkForestReview(reader, soup, config);
}
