// Reconcile every dealt face with its page, deck indexes and rule projection.
import deck from "../../../src/cloudforest/config/deck.mjs";
import { buildRankFactsFromBands as ranksFromBands } from "../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";
import { checkThread } from "./check-thread.mjs";
import { checkForestReview } from "./check-forest-review.mjs";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const WHITESPACE_SEPARATOR = /\s+/;

const checkRules = (reader, config) => {
	const file = reader.settings.files.rulebook;
	const rules = reader.record(reader.settings.roles.deck, file);

	if (!rules) return;

	const { equal, expect, index } = reader.judge(
		reader.settings.roles.deck,
		file,
	);
	const games = index(rules.games, (row) => row.game, {
		path: "$.games",
		field: "game",
	});

	if (config)
		equal(
			[...games.keys()],
			config.games.map((game) => (game === "flash" ? "flash-cards" : game)),
			{
				path: "$.games",
				meaning: "rule games must match the configured game identities",
			},
		);

	const sets = reader.record(
		reader.settings.roles.deck,
		reader.settings.files.closedSets,
	);

	if (sets) {
		const { equal: equalSet } = reader.judge(
			reader.settings.roles.deck,
			reader.settings.files.closedSets,
		);
		const gameSet = sets.findIndex(
			(row) => row.schema === "rules" && row.field === "games[].game",
		);
		equalSet(
			sets[gameSet],
			{
				product: reader.settings.roles.deck,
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
		return ranksFromBands(rules.rank_bands, deck);
	} catch (error) {
		expect(false, "$.rank_bands", error.message);
	}
};

const resolveExpectedPlaces = (cards, ranks, areaOrder) => {
	const prioritiesByArea = new Map(areaOrder.map((area, i) => [area, i]));
	const cardsByPlace = new Map();
	const ordered = cards.toSorted(
		(firstCard, secondCard) =>
			(prioritiesByArea.get(firstCard.area) ?? areaOrder.length) -
			(prioritiesByArea.get(secondCard.area) ?? areaOrder.length),
	);

	for (const card of ordered) {
		const key = card.suit + "/" + card.rank;
		const place = cardsByPlace.get(key);
		if (place) place.count++;
		else cardsByPlace.set(key, { count: 1, first: card.id });
	}

	return deck.suits.flatMap((suit) =>
		deck.ranks.map(({ rank }) => ({
			suit,
			rank,
			creature: ranks.get(rank).creature,
			...(cardsByPlace.get(suit + "/" + rank) ?? { count: 0, first: null }),
		})),
	);
};

const checkPlaces = (reader, file, { places, expected, path }) => {
	const { equal } = reader.judge(reader.settings.roles.deck, file);

	equal(places.length, expected.length, {
		path,
		meaning: "must list every suit and rank combination once",
	});
	for (const [i, place] of places.entries()) {
		if (i >= expected.length) break;
		for (const field of Object.keys(expected[i]))
			equal(place[field], expected[i][field], {
				path: path + "[" + i + "]." + field,
				meaning:
					"deck place " +
					expected[i].suit +
					"/" +
					expected[i].rank +
					" must match its dealt cards",
			});
	}
};

const checkDeckIndex = (reader, soup, { cards, ranks, config }) => {
	const areaFile = reader.settings.files.deckAreas;
	const areas = reader.record(reader.settings.roles.deck, areaFile);
	const places = reader.record(
		reader.settings.roles.deck,
		reader.settings.files.deckPlaces,
	);
	const review = reader.record(
		reader.settings.roles.deck,
		reader.settings.files.deckReview,
	);

	if (areas) {
		const { equal, expect, index } = reader.judge(
			reader.settings.roles.deck,
			areaFile,
		);
		const byArea = index(areas);
		if (soup.index)
			equal([...byArea.keys()], soup.areaIds, {
				path: "$",
				meaning: "deck areas must match Soup’s indexed order and membership",
			});
		for (const [i, row] of areas.entries()) {
			const path = "$[" + i + "]";
			const area = soup.areas.get(row.id);
			if (area)
				equal(row.name, area.name.text, {
					path: path + ".name",
					meaning: "deck area name must agree with Soup",
				});
			equal(
				row.cards,
				cards.filter((card) => card.area === row.id).map((card) => card.id),
				{
					path: path + ".cards",
					meaning:
						"must list the dealt card IDs in their owning area and deal order",
				},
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
		checkPlaces(reader, reader.settings.files.deckPlaces, {
			places,
			expected: resolveExpectedPlaces(
				cards,
				ranks,
				areas.map((area) => area.id),
			),
			path: "$",
		});
	}
	if (review && config) {
		const selectedCards = cards.filter(
			(card) => card.area === config.deckReview.area,
		);
		const { equal } = reader.judge(
			reader.settings.roles.deck,
			reader.settings.files.deckReview,
		);
		equal(review.count, selectedCards.length, {
			path: "$.count",
			meaning:
				"review count must be the number of dealt cards in " +
				config.deckReview.area,
		});
		if (ranks)
			checkPlaces(reader, reader.settings.files.deckReview, {
				places: review.places,
				expected: resolveExpectedPlaces(selectedCards, ranks, []),
				path: "$.places",
			});
	}
};

const checkChoices = (card, page, { judge, path }) => {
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

	index(choices, (id) => id, { path: path + ".right/wrong", field: "" });
	equal(
		Object.keys(labels).sort(calculateTextOrder),
		[...choices].sort(calculateTextOrder),
		{
			path: path + ".choiceLabels",
			meaning: "label keys must match the right and wrong choice IDs",
		},
	);
	for (const id of choices)
		expect(
			id && typeof labels[id] === "string" && labels[id].length > 0,
			path + ".choiceLabels",
			"choice " + id + " must have a nonempty string label",
		);
	if (!page || version !== 1) return;
	equal(labels[right[0]], page.answer.text, {
		path: path + ".choiceLabels",
		meaning: "answer must match the card page",
	});
	equal(wrong.length, page.wrong_choices.length, {
		path: path + ".wrong",
		meaning: "wrong choice count must match the card page",
	});
	for (const [i, choice] of page.wrong_choices.entries()) {
		equal(labels[wrong[i]], choice.text, {
			path: path + ".choiceLabels",
			meaning: "wrong choice " + wrong[i] + " must match its card page",
		});
	}
};

const checkDeckPageQuote = (
	page,
	entry,
	{ path, quoteChecks: { expect, equal } },
) => {
	if (page.quote) {
		const quote = entry.quotes.get(page.quote.id);
		expect(quote, path + ".quote.id", "must name a quote of " + entry.card.id);
		if (quote) {
			equal(page.quote.text, quote.text, {
				path: path + ".quote.text",
				meaning: "must match the service quote",
			});
			const href =
				page.quote.page_address +
				(page.quote.section_id === null ? "" : "#" + page.quote.section_id);
			equal(href, quote.href, {
				path: path + ".quote.page_address",
				meaning: "must match the cited quote address",
			});
		}
	}
};

const checkDeckPages = (reader, soup, cards) => {
	const file = reader.settings.files.deckPages;
	const pages = reader.record(reader.settings.roles.deck, file);

	if (!pages) return;

	const judge = reader.judge(reader.settings.roles.deck, file);
	const { equal, expect, index, icon } = judge;
	const byId = index(pages);

	if (cards)
		equal(
			[...byId.keys()].sort(calculateTextOrder),
			[...cards.keys()].sort(calculateTextOrder),
			{ path: "$", meaning: "page IDs must match all dealt card IDs" },
		);
	for (const [i, page] of pages.entries()) {
		const path = "$[" + i + "]";
		const card = cards?.get(page.id);
		const entry = card && soup.readCard(card.area, card.service);
		if (card) {
			equal(page.service.id, card.service, {
				path: path + ".service.id",
				meaning: "page must name its dealt card’s service",
			});
			equal(page.rests_on, card.rests_on, {
				path: path + ".rests_on",
				meaning: "page evidence must match its dealt card",
			});
			equal(page.prompt.clue !== null, card.hasClue, {
				path: path + ".prompt.clue",
				meaning: "clue presence must match its dealt card",
			});
		}
		if (entry) {
			equal(page.service.name, entry.card.name.text, {
				path: path + ".service.name",
				meaning: "page name must belong to " + entry.card.id,
			});
			equal(page.service.short_name, entry.card.shortName?.text ?? null, {
				path: path + ".service.short_name",
				meaning: "short name must belong to " + entry.card.id,
			});
			equal(page.service.icon, entry.card.icon, {
				path: path + ".service.icon",
				meaning: "artwork must belong to " + entry.card.id,
			});
			checkDeckPageQuote(page, entry, { path, quoteChecks: judge });
		}
		icon(page.service.icon, path + ".service.icon");
		checkThread(judge, soup, { relationship: page, path });
		expect(
			page.quote?.page_address ||
				page.thread.some((line) => line.pages.some(Boolean)),
			path + ".thread",
			"must supply an AWS page when there is no selected quote",
		);
	}

	return byId;
};

const checkSetup = (reader, config) => {
	const askFile = reader.settings.files.setupAsks;
	const asks = reader.record(reader.settings.roles.deck, askFile);

	if (asks) {
		const { index, expect } = reader.judge(reader.settings.roles.deck, askFile);
		index(asks, (row) => row.kind, { path: "$", field: "kind" });
		for (const [i, row] of asks.entries()) {
			index(row.wordings, (text) => text, {
				path: "$[" + i + "].wordings",
				field: "",
			});
			for (const [j, text] of row.wordings.entries())
				expect(
					text.trim().length > 0,
					"$[" + i + "].wordings[" + j + "]",
					"wording must hold text",
				);
		}
	}

	const file = reader.settings.files.setupNames;
	const names = reader.record(reader.settings.roles.deck, file);

	if (!(names && config)) return;

	const { expect, index } = reader.judge(reader.settings.roles.deck, file);
	const bounds = config.seatNames;

	expect(
		names.length >= bounds.minimumSuggestions &&
			names.length <= bounds.maximumSuggestions,
		"$",
		"suggestion count must be within configured bounds",
	);
	index(names, (row) => row.name, { path: "$", field: "name" });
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
				row.name.split(WHITESPACE_SEPARATOR).length <= bounds.maximumWords,
			path + ".name",
			"name must be trimmed and meet configured bounds",
		);
	}
};

const checkFaceIdentity = (card, entry, { expect, path }) => {
	const [pointer, family, ...extra] = card.id.split("#");
	const [service, line, ...segments] = pointer.split("/");

	expect(
		service === card.service && family === card.family && extra.length === 0,
		path,
		"face identity must belong to its service and family",
	);
	if (!entry) return;

	const statement = segments.length === 0 && entry.lines.has(line);
	const hasComparison = entry.facts.has(pointer);
	// Pick-type IDs may name the part shared by the comparison cells.
	const comparedPart =
		entry.parts.has(pointer) &&
		card.rests_on.some((reference) => reference.startsWith(pointer + ":"));

	expect(
		statement || hasComparison || comparedPart,
		path,
		"no identity evidence in the Soup card for " + pointer,
	);
};

const checkSiteSettings = (value, { expect }) => {
	const games =
		Array.isArray(value?.games) &&
		value.games.every((game) => typeof game === "string" && game.length > 0);
	const hasDeckArea = typeof value?.deckReview?.area === "string";
	const hasGalleryArea = typeof value?.soupArea === "string";
	const bounds =
		isRecord(value?.seatNames) &&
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
	expect(hasDeckArea, "$.deckReview.area", "must name a deck review area");
	expect(hasGalleryArea, "$.soupArea", "must name a Soup area for the gallery");
	expect(
		bounds,
		"$.seatNames",
		"must hold positive name and suggestion bounds",
	);

	return games && hasDeckArea && hasGalleryArea && bounds;
};

export const checkForest = (reader, soup) => {
	const file = reader.settings.files.deckCards;
	const cards = reader.record(reader.settings.roles.deck, file);
	const config = reader.config(
		reader.settings.roles.deck,
		reader.settings.files.siteSettings,
		checkSiteSettings,
	);
	const ranks = checkRules(reader, config);
	const judge = reader.judge(reader.settings.roles.deck, file);
	const { expect, equal, index } = judge;
	const byId = cards && index(cards);
	const pages = checkDeckPages(reader, soup, byId);

	if (cards) {
		checkDeckIndex(reader, soup, { cards, ranks, config });
		for (const [i, card] of cards.entries()) {
			const path = "$[" + i + "]";
			const entry = soup.readCard(card.area, card.service);
			if (soup.index)
				expect(
					entry,
					path + ".service",
					"must name a Soup card in " + card.area,
				);
			checkFaceIdentity(card, entry, { expect, path: path + ".id" });
			const rank = ranks?.get(card.rank);
			if (rank)
				for (const field of Object.keys(rank))
					equal(card[field], rank[field], {
						path: path + "." + field,
						meaning: "field must agree with the rank band of " + card.rank,
					});
			checkChoices(card, pages?.get(card.id), { judge, path });
		}
	}
	checkSetup(reader, config);
	checkForestReview(reader, soup, config);
};
