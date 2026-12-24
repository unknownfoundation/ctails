// The setup, Start admission and the named failures of a missing record in the composed Forest pages.
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { it } from "node:test";
import { runForestModules } from "../../../../support/cloudforest/module-probe.mjs";
import assert from "node:assert/strict";
import {
	forest,
	buildPrintedCard as printedCard,
	buildPrintedRank,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { cards } from "../../../../../src/cloudforest/build/content/content.mjs";
import {
	isOfferReady,
	resolveSelectedOffer,
} from "../../../../../src/cloudforest/engine/offer.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { readSceneList } from "../../../../browser/shared/support/scene-list.mjs";

import {
	read,
	base,
	html,
	gameData,
	noop,
	registry,
	setup,
} from "../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import "../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../../../src/cloudforest/adapters/parts.mjs";
import "../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import "../../../../../src/cloudforest/features/setup/managers/start-table.mjs";

const OPEN_EXPORT_READ_FILE_SYNC_PATTERN = /\b(?:openExport|readFileSync)\b/;
const SUPPLEMENTS_ANSWER_TIMES_PATTERN = /supplements\/answer-times/;
const CARDS_PER_GAME_PER_ROUND_PATTERN = /cardsPerGame|perRound/;
const DATA_LEAST_PATTERN = /data-least=/;
const STARTS_FOUR_SEATS_PATTERN = /starts with four seats/;
const DATA_PAGE_PATTERN = /data-page-of="3"/;
const PAGE_PATTERN = /page/i;
const CONFIG_DECK_ABSENT_RANK_PATTERN = /config\/deck\.mjs: absent-rank/;
const CLASS_NAME_DISPLAY_LEAD_PATTERN = /class="(?:name|display-lead)"/;

startPageInputs();

it("the page projections read local records and supplements only through content", () => {
	assert.doesNotMatch(
		read(`${base}build/content/page-data.mjs`),
		OPEN_EXPORT_READ_FILE_SYNC_PATTERN,
	);
	assert.doesNotMatch(
		read(`${base}build/content/rules.mjs`),
		SUPPLEMENTS_ANSWER_TIMES_PATTERN,
	);
});

it("the setup ships only the live menu and the table has no duplicate length configuration", () => {
	assert.equal(
		readSourceRecord(read(`${base}config/site.mjs`)).rounds,
		undefined,
	);
	assert.equal(gameData.offers["last-card"].length, undefined);
	assert.doesNotMatch(
		JSON.stringify(gameData.offers),
		CARDS_PER_GAME_PER_ROUND_PATTERN,
	);
	assert.doesNotMatch(html["index.html"], DATA_LEAST_PATTERN);
});

it("the opening index restores saved IDs for every area of the generated deck", async () => {
	const { state, storage } = setup("");
	for (const { id, cards: dealtCards } of forest.parts) {
		storage.set(
			`cloudforest.answered.${id}`,
			JSON.stringify({ v: 1, ids: [dealtCards[0].id, "retired-card"] }),
		);
	}
	await state.loadAnswerIndex();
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
					row.state === `?step=3&game=ladder&seats=${seats}&areas=${area}`,
			),
		);
	}
});

it("four-seat Collect offers a list size and Start for Identity", () => {
	const offer = resolveSelectedOffer({
		rule: ruleBook.games.collect,
		cards: forest.cards,
		areas: ["identity"],
		seats: 4,
	});
	assert.deepEqual(offer.reasons, []);
	assert.deepEqual(offer.menu, [3, 4, 5]);
	assert.match(
		registry.states.find(
			(row) => row.state === "?step=3&game=collect&seats=4&areas=identity",
		)?.shows ?? "",
		STARTS_FOUR_SEATS_PATTERN,
	);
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

it("a missing joined page names the review card", (t) => {
	const id = forest.cards[0].id,
		saved = forest.pages[id];
	t.after(() => {
		forest.pages[id] = saved;
	});
	delete forest.pages[id];
	assert.throws(
		() => printedCard(id),
		(error) => error.message.includes(id) && PAGE_PATTERN.test(error.message),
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
	missing.startPageData();
	assert.throws(
		() => missing.buildPrintedCard(card.id),
		(error) =>
			[card.id, card.suit, card.rank, "artwork"].every((key) =>
				error.message.includes(key),
			),
	);
	assert.throws(
		() => buildPrintedRank("absent-rank"),
		new RegExp(CONFIG_DECK_ABSENT_RANK_PATTERN),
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

it("the rules pages have no obsolete name or preface markup", () => {
	for (const game of ["last-card", "ladder", "collect", "flash"])
		assert.doesNotMatch(
			html[`rules-${game}.html`],
			CLASS_NAME_DISPLAY_LEAD_PATTERN,
		);
});

it("Start uses admission even though Last card has no length menu", async () => {
	const starts = [];
	const startGame = runForestModules({
		paths: ["features/setup/managers/start-table.mjs"],
		source: "\nstartGame",
		sandbox: {
			readChosenSetupValue: () => "2",
			seatsParameter: "seats",
			GAME_LAST_CARD: "last-card",
			START: "start",
			pageDocument: { getElementById: () => null },
			readStartButton: () => ({}),
			paintStartDisabled: noop,
			paintStartAvailability: noop,
			setupDialogElement: { dataset: { game: "last-card", page: "2" } },
			showAreasLine: noop,
			soundOn: false,
			gameData: { offers: ruleBook.games },
			isOfferReady,
			currentOffer: { counts: [], reasons: [] },
			loadTable: noop,
			loadBoardViews: noop,
			buildSetupPosition: (_, seats) => ({ seats }),
			startPlaying: (game, draft) => starts.push([game, draft.seats]),
		},
	});
	await startGame();
	assert.deepEqual(starts, [["last-card", "2"]]);
});

it("the presses gate can start Last card from its settings", () => {
	const scenes = readSceneList("cloudforest", "presses", { required: true });
	const scene = scenes.find(({ name }) => name === "start Last card");
	assert.deepEqual(
		scene?.steps.map(({ press }) => press),
		["#start"],
	);
});

it("the source inventory counts each Diamond rank before the deck filters out empty ranks", () => {
	const places = forest.places.filter((p) => p.suit === "what");
	const dealtCards = forest.parts.flatMap((part) => part.cards);
	assert.equal(places.length, 13);
	for (const { rank, first, count } of places) {
		const matching = dealtCards.filter(
			(card) => card.suit === "what" && card.rank === rank,
		);
		assert.equal(first, matching[0]?.id ?? null);
		assert.equal(count, matching.length);
	}
});
