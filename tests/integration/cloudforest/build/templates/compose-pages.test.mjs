// The setup, Start admission and the named failures of a missing record in the composed Forest pages.

import assert from "node:assert/strict";
import { it } from "node:test";
import { loadDecks } from "../../../../../src/cloudforest/adapters/parts.mjs";
import { cards } from "../../../../../src/cloudforest/build/content/content.mjs";
import {
	forest,
	buildPrintedCard as printedCard,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { deck } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveSelectedOffer } from "../../../../../src/cloudforest/engine/offer.mjs";
import { applyAnswerIndex } from "../../../../../src/cloudforest/adapters/answer-index.mjs";
import {
	applyAskedAreas,
	readSetupAreas,
} from "../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applySeatCount,
	applySelectedGame,
	showSetup,
} from "../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import {
	bindStartTable,
	startGame,
} from "../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import {
	chunks,
	gameData,
	html,
	noop,
	registry,
	setup,
} from "../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import "../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";

const FOUR_SERVICE_LIST_PATTERN = /a list of 4 services/;

const CARDS_PER_GAME_PER_ROUND_PATTERN = /cardsPerGame|perRound/;

const DATA_LEAST_PATTERN = /data-least=/;

const DATA_PAGE_PATTERN = /data-page-of="3"/;

readPageInputs();

it("marks every packed Flash point number with its configured band and display word", () => {
	const parts = Object.entries(chunks).filter(([part]) =>
		part.startsWith("deck-"),
	);
	assert.ok(parts.length > 0);
	for (const [, records] of parts) {
		assert.ok(records.length > 0);
		for (const record of records) {
			const worth = [...listMarkupNodes(parseHtml(record.flashFace))].find(
				(node) => node.attributes?.class === "rank worth",
			);
			assert.ok(worth, record.id);
			assert.equal(worth.attributes["data-label"], "deck.worth");
			assert.deepEqual(JSON.parse(worth.attributes["data-label-fill"]), {
				n: {
					setting: `cloudforest/config#games.flash.pointsByPrintedBand.${record.band}`,
				},
			});
			assert.equal(
				readTextContent(worth),
				String({ low: 100, middle: 200, court: 300, ace: 300 }[record.band]),
			);
			assert.ok(!record.face.includes('class="rank worth"'));
		}
	}
});

it("the setup ships only the live menu and the table has no duplicate length configuration", () => {
	assert.equal(gameData.offers["last-card"].length, undefined);
	assert.doesNotMatch(
		JSON.stringify(gameData.offers),
		CARDS_PER_GAME_PER_ROUND_PATTERN,
	);
	assert.doesNotMatch(html["index.html"], DATA_LEAST_PATTERN);
});

it("the opening index restores saved IDs for every area of the generated deck", async (test) => {
	const { state, storage } = setup("", test);
	for (const { id, cards: dealtCards } of forest.parts) {
		storage.set(
			`cloudforest.answered.${id}`,
			JSON.stringify({ v: 1, ids: [dealtCards[0].id, "retired-card"] }),
		);
	}
	await state.applyAnswerIndex();
	for (const { id, cards: dealtCards } of forest.parts)
		assert.deepEqual(state.answerHistory.buildAnsweredIds(id), [
			dealtCards[0].id,
		]);
});

it("Ladder offers all heights for a single area", () => {
	for (const [area, seats] of [
		["storage", 4],
		["containers", 3],
		["generative-ai", 1],
	]) {
		const offer = resolveSelectedOffer({
			rule: ruleBook.games.ladder,
			cards: forest.cards,
			areas: [area],
			seats,
			answerSeconds: 120,
		});
		assert.deepEqual(offer.menu, [5, 10, 15]);
		assert.deepEqual(offer.counts, [5, 10, 15]);
		assert.ok(
			registry.states.some(
				(row) =>
					row.state ===
					`?screen=setup&step=game&game=ladder&seats=${seats}&areas=${area}`,
			),
		);
	}
});

it("four-seat Collect offers a list size and Start for Identity", async (test) => {
	const offer = resolveSelectedOffer({
		rule: ruleBook.games.collect,
		cards: forest.cards,
		areas: ["identity"],
		seats: 4,
	});
	assert.deepEqual(offer.reasons, []);
	assert.deepEqual(offer.menu, [3, 4, 5]);
	assert.deepEqual(offer.counts, [3, 4, 5]);
	const { dialog } = setup("screen=setup&step=game&game=last-card", test);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame("collect");
	showSetup(2);
	dialog.querySelector('input[name="seats"][value="4"]').checked = true;
	applySeatCount("4");
	applyAskedAreas(["identity"]);
	const starts = [];
	bindStartTable({
		applyTableResources: noop,
		loadBoardViews: noop,
		startPlaying: (game, draft) =>
			starts.push([game, draft.seats.length, draft.areas]),
	});
	assert.equal(dialog.querySelector("#start").disabled, false);
	await startGame();
	assert.deepEqual(starts, [["collect", 4, ["identity"]]]);
});

it("setup holds seats and names on its first step, and on its second the answer mode first, then the length, timer and areas", () => {
	const dialog = html["index.html"].slice(
		html["index.html"].indexOf('id="set"'),
	);
	const ordered = [
		"page-1-heading",
		"setup.seats",
		"setup.players",
		"page-2-heading",
		"setup.answers",
		"setup.length",
		"setup.timer",
		"setup.caption",
		"areas.heading",
	];
	const positions = ordered.map((key) => dialog.indexOf(key));
	assert.ok(
		positions.every(
			(position, i) =>
				position >= 0 && (i === 0 || position > positions[i - 1]),
		),
	);
	assert.doesNotMatch(html["index.html"], DATA_PAGE_PATTERN);
});

it("setup offers only one, two and three minutes in the timer controls", () => {
	const dialog = [...listMarkupNodes(parseHtml(html["index.html"]))].find(
		(node) => node.attributes?.id === "set",
	);
	const timers = [...listMarkupNodes(dialog)].filter(
		(node) => node.name === "input" && node.attributes.name === "timer",
	);
	assert.deepEqual(
		timers.map(({ attributes }) => [attributes.type, attributes.value]),
		[
			["radio", "60"],
			["radio", "120"],
			["radio", "180"],
		],
	);
});

it("a missing illustration identifies the card and a missing rank identifies its config key", async (t) => {
	const card = forest.cards[0];
	assert.ok(printedCard(card.id).art);
	const sheet = cards.sheet;
	t.after(() => {
		cards.sheet = sheet;
	});
	cards.sheet = sheet.filter(
		(slot) => slot.suit !== card.suit || slot.rank !== card.rank,
	);
	const missing = await import(
		"../../../../../src/cloudforest/build/content/page-data.mjs?missing-illustration"
	);
	missing.buildPageData();
	assert.throws(
		() => missing.buildPrintedCard(card.id),
		(error) =>
			[card.id, card.suit, card.rank, "artwork"].every((key) =>
				error.message.includes(key),
			),
	);
	cards.sheet = sheet;
	const ranks = deck.ranks;
	t.after(() => {
		deck.ranks = ranks;
	});
	deck.ranks = ranks.filter(({ rank }) => rank !== card.rank);
	const missingRank = await import(
		"../../../../../src/cloudforest/build/content/page-data.mjs?missing-rank"
	);
	missingRank.buildPageData();
	assert.throws(
		() => missingRank.buildPrintedCard(card.id),
		(error) =>
			error.message.includes("Missing Forest rank in config/deck.mjs") &&
			error.message.includes(card.rank),
	);
});

it("every printed question card on the Flash rules page carries its area on its caption, with no service name", () => {
	const faces = [
		...listMarkupNodes(parseHtml(html["rules-flash.html"])),
	].filter(
		(node) =>
			node.name === "span" &&
			node.attributes?.class?.split(" ").includes("card") &&
			node.attributes["data-kind"] !== "joker" &&
			[...listMarkupNodes(node)].some(
				(part) => part.attributes?.class === "caption",
			),
	);
	assert.ok(faces.length > 0);
	for (const face of faces) {
		const captions = [...listMarkupNodes(face)].filter(
			(node) => node.attributes?.class === "caption",
		);
		// the page draws a card as a picture, so it carries no id; its caption must still be an area's name
		assert.equal(captions.length, 1);
		assert.ok(
			Object.values(forest.areaNames).includes(readTextContent(captions[0])),
			readTextContent(captions[0]),
		);
		assert.ok(
			![...listMarkupNodes(face)].some(
				(node) =>
					node.attributes?.class?.includes("service-name") ||
					(node.name === "img" && node.attributes?.src?.includes("/aws/")),
			),
		);
	}
});

it("Start uses admission even though Last card has no length menu", async (test) => {
	const starts = [];
	const { dialog } = setup("screen=setup&step=game&game=last-card", test);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame("last-card");
	showSetup(2);
	bindStartTable({
		applyTableResources: noop,
		loadBoardViews: noop,
		startPlaying: (game, draft) =>
			starts.push([game, String(draft.seats.length)]),
	});
	assert.equal(dialog.querySelector(".length").hidden, true);
	await startGame();
	assert.deepEqual(starts, [["last-card", "2"]]);
});

it("all four rules pages read the five family notices in their published order and load only the family press script", () => {
	for (const game of ["last-card", "ladder", "collect", "flash"]) {
		const nodes = [...listMarkupNodes(parseHtml(html[`rules-${game}.html`]))];
		const notices = nodes.filter((node) =>
			Object.hasOwn(node.attributes ?? {}, "data-notice"),
		);
		assert.deepEqual(
			notices.map((node) => node.attributes["data-notice"]),
			["unofficial", "text-licence", "marks", "code-licence", "icons"],
		);
		assert.deepEqual(
			notices.map((node) =>
				readTextContent(
					[...listMarkupNodes(node)].find(
						(child) =>
							child.name === "span" &&
							Object.hasOwn(child.attributes ?? {}, "data-label"),
					),
				),
			),
			[
				"This site is not affiliated with, endorsed by or sponsored by Amazon Web Services. AWS’s names, marks and icons belong to AWS. The site is provided as it is, for learning; it is not professional advice.",
				"The passages this page quotes from AWS’s documentation are also under the",
				"AWS’s names and marks belong to AWS:",
				"Our code is under the MIT License. Our text is under CC BY-SA 4.0.",
				"AWS’s icons, unaltered, each only beside the service it names:",
			],
		);
		assert.deepEqual(
			nodes
				.filter((node) => node.name === "script" && node.attributes.src)
				.map((node) => node.attributes.src),
			["../shared/sound/press.js"],
		);
	}
});

it("the game menu prints the distinct player ranges", () => {
	const games = [...listMarkupNodes(parseHtml(html["index.html"]))].filter(
		(node) =>
			node.name === "li" && node.attributes?.class?.split(" ").includes("game"),
	);
	assert.deepEqual(
		games.map((game) => [
			game.attributes["data-game"],
			readTextContent(
				[...listMarkupNodes(game)].find(
					(node) => node.attributes?.class === "game-seats",
				),
			),
		]),
		[
			["last-card", "2–4 players"],
			["ladder", "1–4 players"],
			["collect", "2–4 players"],
			["flash", "1–4 players"],
		],
	);
});

it("Collect gives unknown fragment targets the default four-service reading", () => {
	const nodes = [...listMarkupNodes(parseHtml(html["rules-collect.html"]))];
	assert.equal(
		nodes.some((node) => node.attributes?.id === "services-9"),
		false,
	);
	const defaults = nodes.filter((node) =>
		Object.hasOwn(node.attributes ?? {}, "data-collect-default"),
	);
	assert.equal(defaults.length, 1);
	assert.match(readTextContent(defaults[0]), FOUR_SERVICE_LIST_PATTERN);
	const alternatives = nodes.filter(
		(node) => node.attributes?.class === "collect-list-choice",
	);
	assert.deepEqual(
		alternatives.map((node) => node.attributes.id),
		["services-3", "services-5"],
	);
});
