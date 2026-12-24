// Exercise the page builder against a temporary copy of the Forest locale.
import { startGameTables } from "../../../src/cloudforest/adapters/game-tables.mjs";

import assert from "node:assert/strict";
import {
	cpSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { before, it } from "node:test";
import { pathToFileURL } from "node:url";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { copySourceTree } from "../../../scripts/shared/testing/roots.mjs";
import { writeFixtureSiteRegistry } from "../../../scripts/shared/testing/site-registry.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	bindEndingScreen,
	startBoardPage,
} from "../../../src/cloudforest/adapters/board-page.mjs";
import { writeScriptWordsFromPage } from "../../../src/cloudforest/adapters/script-words.mjs";
import { startTabTitle } from "../../../src/cloudforest/features/tab-title/tab-title.mjs";
import { formatCardName } from "../../../src/cloudforest/features/table/managers/card-names.mjs";
import {
	applyPortraitNames,
	applyScoreLine,
	formatPlaceLabel,
} from "../../../src/cloudforest/features/table/managers/seats.mjs";
import {
	applyTableWords,
	formatWord,
	hasWord,
} from "../../../src/cloudforest/shared/script-word-book.mjs";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { probeOwlSpeech } from "../../fixtures/cloudforest/owl-speech-probe.mjs";
import { builtDocument } from "../../fixtures/shared/built-document.mjs";

const ID_WORDS_PATTERN = /id="words">([^<]+)/;

const DATA_LABEL_KIND_PATTERN = /data-label="kind\./;

const TITLE_CLOUD_FOREST_PATTERN = /<title>Cloud Forest \/ [^<]+<\/title>/;

const CARD_EFFECT_LOST_PATTERN = /The card’s effect is lost/;

const TAKES_CARDS_PATTERN = /takes 2 cards/;

const STEP_STEP_PATTERN = /Step by step\./;

const SEEN_MASKED_FRIDAY_DEPLOYER_PATTERN = /\[seen as masked\]Friday Deployer/;

const REVIEW_ANIMALS_UNKNOWN_PATTERN = /review\.animals\.unknown/;

const MISSED_RIGHT_PATTERN = />Missed<.*>Right</;

const POINTS_PATTERN = /10 points/;

const ARIA_LABEL_CLOUD_SOUP_PATTERN = /aria-label="Cloud Soup — Amazon S3/;

const ARIA_LABEL_AWS_PAGE_PATTERN =
	/aria-label="AWS page — AWS Backup Vault Lock/;

const THIS_CARD_MOVES_YOU_PATTERN = /This card moves you 3 rungs\. Rung 0\./;

const ABSENT_WORD_PATTERN = /absent\.word/;

const FLASH_POINTS = 10;

const LADDER_CARD_WEIGHT = 3;

const translations = {
	site: { tabTitle: "{site} / {title}" },
	review: {
		questionMark: "¿",
		animals: { raccoon: "masked", fox: "brush" },
		sign: { gain: "↑" },
	},
	rules: { ladder: { goal: "Step by step." } },
	question: { mark: " / " },
	score: {
		place: "place {suffix}",
		first: "gold",
		second: "silver",
		list: "{next}{between}{first}",
	},
	deck: {
		slotCreature: " (kind {creature})",
		slotCount: { one: "card {count}", many: "cards {count}" },
	},
	seat: {
		cardCount: "{cards} with {name}",
		control: "{label} by {name}",
		portrait: " [seen as {animal}]",
		withPortrait: "{portrait}{name}",
		portraits: " [{animals}]",
	},
	announce: { card: "{rank} / {kind}", cardCaption: "{caption} ({card})" },
};

const substitute = (tree, changes) => {
	for (const [key, value] of Object.entries(changes)) {
		if (typeof value === "string") tree[key] = value;
		else substitute(tree[key], value);
	}
};

const textOf = (markup) =>
	[...listMarkupNodes(parseHtml(markup))]
		.filter((n) => n.type === "text")
		.map((n) => n.text)
		.join("");

before(async () => {
	const root = buildTestScratch("forest-words-");
	try {
		const app = join(root, "src/cloudforest");
		mkdirSync(app, { recursive: true });
		cpSync(
			new URL("../../../scripts/", import.meta.url),
			join(root, "scripts"),
			{ recursive: true },
		);
		copySourceTree(root, ["src/shared", "src/cloudforest", "data/cloudforest"]);
		writeFixtureSiteRegistry(root, { includeAllSites: true });
		for (const [group, changes] of Object.entries(translations)) {
			const path = buildSourceFileReader(root).resolvePhysicalFile(
				join(
					app,
					"locales",
					`${
						{ act: "action", gamedescription: "game-description" }[group] ??
						group
					}.mjs`,
				),
			);
			const tree = readSourceRecord(readFileSync(path, "utf8"));
			substitute(tree, changes);
			writeFileSync(path, renderSourceRecord(tree));
		}
		const page = await import(
			pathToFileURL(
				buildSourceFileReader(root).locate(
					join(app, "build/templates/compose-pages.mjs"),
				),
			)
		);
		({ readSiteWord } = await import(
			pathToFileURL(
				buildSourceFileReader(root).locate(
					join(app, "build/content/locales.mjs"),
				),
			)
		));
		const { readPageInputs } = await import(
			pathToFileURL(
				buildSourceFileReader(root).locate(join(app, "build/page-inputs.mjs")),
			)
		);
		readPageInputs();
		pages = page.buildPages({ pageAssets: PAGE_ASSETS });
		parts = page.buildParts(PAGE_ASSETS);
		Object.assign(
			words,
			JSON.parse(pages["index.html"].match(ID_WORDS_PATTERN)[1]),
			parts.table.words,
		);
	} finally {
		rmSync(root, { recursive: true });
	}
});

let pages, parts, readSiteWord;

const words = {};

it("no question kind is printed on the play cards of the rules pages", () => {
	for (const file of [
		"rules-last-card.html",
		"rules-ladder.html",
		"rules-collect.html",
	])
		assert.doesNotMatch(pages[file], DATA_LABEL_KIND_PATTERN);
});

const runtime = (test) => {
	const page = builtDocument(pages["index.html"]);
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	startBoardPage({ params: {} });
	startGameTables(() => "wide");
	writeScriptWordsFromPage();
	applyTableWords(parts.table.words);
	return { page, formatWord };
};

it("uses the same tab title format on the rules pages, setup and end screens", (test) => {
	assert.match(pages["rules-ladder.html"], TITLE_CLOUD_FOREST_PATTERN);
	const { page } = runtime(test);
	let updateTabTitle;
	test.after(() => Reflect.deleteProperty(globalThis, "MutationObserver"));
	globalThis.MutationObserver = class {
		constructor(update) {
			updateTabTitle = update;
		}
		observe = () => undefined;
	};
	const main = page.getElementById("main");
	main.dataset.screen = "setup";
	startTabTitle(() => undefined);
	assert.equal(page.title, "Cloud Forest / Choose a game");
	main.dataset.screen = "end";
	bindEndingScreen({ dataset: { game: "last-card" } });
	applyTableWords({ "game.last-card": { one: "Last card" } });
	updateTabTitle();
	assert.equal(page.title, "Cloud Forest / Last card");
});

it("keeps the lost-effect explanation and leaves the draw count to the table", async (test) => {
	const { buildLastCardBoardPresentation: renderLastCardBoard } = await import(
		"../../../src/cloudforest/features/table/managers/game-board-presentation.mjs"
	);
	const word = runtime(test).formatWord;
	const q = { placeId: "one", handEffect: 2, seats: ["1"] };
	const { question } = renderLastCardBoard({
		tablePosition: {
			question: q,
			seats: [{ id: "1" }, { id: "2" }],
			zones: { "hand:1": ["a", "b"] },
			rules: { game: {} },
			cardPlaces: { one: { kind: "queen" } },
		},
		activeQuestion: q,
		result: { outcome: "wrong", seat: "1" },
		name: () => "{count} and Pat",
		words: word,
		formatWord: word,
		question: ({ effect }) => effect,
	});
	assert.match(question, CARD_EFFECT_LOST_PATTERN);
	assert.doesNotMatch(question, TAKES_CARDS_PATTERN);
});

it("uses the translated Ladder goal", () => {
	assert.match(textOf(pages["rules-ladder.html"]), STEP_STEP_PATTERN);
});

it("renders the selected animal labels and the spoken card without reading a filename as a word", (test) => {
	assert.match(textOf(parts.table.board), SEEN_MASKED_FRIDAY_DEPLOYER_PATTERN);
	const { page } = runtime(test);
	const table = page.getElementById("table");
	table.innerHTML =
		'<div class="card" data-kind="how"><span class="rank">Q</span><span class="caption">Storage</span></div><div class="seat"><div class="who"><b>River</b><span class="visually-hidden"></span></div></div>';
	assert.equal(
		formatCardName(table.querySelector(".card")),
		"Storage (Q / How it works)",
	);
	const plate = table.querySelector(".seat");
	applyPortraitNames(plate, ["raccoon"]);
	assert.equal(plate.textContent, " [masked]River");
	assert.throws(
		() => applyPortraitNames(plate, ["unknown"]),
		new RegExp(REVIEW_ANIMALS_UNKNOWN_PATTERN),
	);
});

it("keeps a digit-free place translation and reorders the score pairs", (test) => {
	const { page } = runtime(test);
	assert.equal(formatPlaceLabel(1, false, 1), "place gold");
	assert.equal(formatPlaceLabel(2, false, 1), "place silver");
	const score = page.createElement("div");
	const RIGHT_ANSWERS = 4;
	applyScoreLine(score, { cardsLeft: 0, right: RIGHT_ANSWERS });
	assert.equal(score.textContent, "4 right / 0 cards left");
	assert.equal(score.children[1].className, "visually-hidden");
});

it("formats each named source, Flash verdict and points with their slots in locale order", async (test) => {
	const { buildTableBoardView: buildBoardView } = await import(
		"../../../src/cloudforest/features/table/managers/board-presentation.mjs"
	);
	const { buildFlashBoardPresentation: renderFlashBoard } = await import(
		"../../../src/cloudforest/features/table/managers/game-board-presentation.mjs"
	);
	const { formatHtmlText } = await import(
		"../../../src/shared/markup/escape.mjs"
	);
	const card = {
		id: "card",
		kind: "what",
		area: "one",
		band: "low",
		face: '<span class="card"><b class="rank">2</b></span>',
		flashFace: `<span class="card"><b class="rank worth">${FLASH_POINTS}</b></span>`,
		right: ["answer"],
		choiceLabels: { answer: "Yes" },
		page: {
			prompt: { ask: "Ask", clue: "Clue" },
			answer: "Yes",
			explanation: "From the card.",
			service: "Amazon S3",
			soup: ["../s3/"],
			soupNames: ["Amazon S3"],
			sources: [
				"https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html",
			],
		},
	};
	const table = {
		seats: [{ id: "1", animals: ["fox"] }],
		turnSeat: "1",
		game: "flash",
		asked: [card.id],
		zones: { laid: [card.id] },
		flash: { questions: [card.id], slots: { [card.id]: card.id } },
		rules: { game: { points: { low: FLASH_POINTS } } },
		question: {
			id: card.id,
			slotId: card.id,
			judged: true,
			revealed: true,
			picks: [],
			mode: "aloud",
		},
		results: [{ outcome: "right", delta: FLASH_POINTS }],
	};
	const draw = (currentTable) =>
		buildBoardView({
			table: currentTable,
			areaNames: { one: "Storage" },
			flashWorth: () => FLASH_POINTS,
			cards: new Map([[card.id, card]]),
			actions: [
				{ type: "mark", outcome: "right" },
				{ type: "mark", outcome: "wrong" },
			],
			names: { 1: "A & B" },
			formatWord: runtime(test).formatWord,
			hasWord,
			escape: formatHtmlText,
			render: renderFlashBoard,
		});
	const marks = draw({
		...table,
		question: { ...table.question, judged: false },
	}).question.actions;
	const answer = draw(table).question.body;
	assert.match(marks, MISSED_RIGHT_PATTERN);
	assert.match(textOf(answer), POINTS_PATTERN);
	assert.match(answer, ARIA_LABEL_CLOUD_SOUP_PATTERN);
	assert.match(answer, ARIA_LABEL_AWS_PAGE_PATTERN);
});

for (const [actor, name, count] of [
	["one", "Rowan", 1],
	["two", "Willow", 2],
]) {
	it(`keeps ${name}’s draw receipt while a playable card has focus`, async (test) => {
		const scene = {
			owl: {
				key: "choose",
				index: 0,
				fields: { seat: actor, focusedCard: "ace" },
			},
			plates: { [actor]: { keys: [0] } },
		};
		const fixture = await probeOwlSpeech(test, {
			scene,
			variants: { choose: ["{name} Choose a card. {detail}"] },
			words,
		});
		const t = {
			game: "ladder",
			covers: [],
			ladder: {},
			takenThisTurn: count,
			rules: { game: { aceWeight: LADDER_CARD_WEIGHT } },
			cardPlaces: { ace: { type: "hard" } },
			seats: [
				{ id: "one", slots: [0], animals: ["fox"] },
				{ id: "two", slots: [1], animals: ["hare"] },
			],
			playerNames: { one: "Rowan", two: "Willow" },
		};
		fixture.applyTableOwl(t, [{ type: "play", id: "ace" }], "focus");
		assert.match(
			fixture.prompt.textContent,
			new RegExp(`^${name} Choose a card`),
		);
		assert.match(fixture.prompt.textContent, THIS_CARD_MOVES_YOU_PATTERN);
		assert.match(
			fixture.prompt.textContent,
			new RegExp(`You drew ${count} cards? to find a play`),
		);
	});
}

it("names the missing locale key at the build and page boundaries", (test) => {
	assert.throws(
		() => readSiteWord("absent.word"),
		new RegExp(ABSENT_WORD_PATTERN),
	);
	assert.throws(
		() => runtime(test).formatWord("absent.word"),
		new RegExp(ABSENT_WORD_PATTERN),
	);
});
