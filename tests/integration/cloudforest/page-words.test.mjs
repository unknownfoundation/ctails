// Exercise the page builder against a temporary copy of the Forest locale.
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { writeFixtureSiteRegistry } from "../../../scripts/shared/testing/site-registry.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
import "../../../src/cloudforest/shared/seat-places.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/adapters/script-words.mjs";
import "../../../src/cloudforest/features/table/managers/creature-motion.mjs";
import "../../../src/cloudforest/features/table/managers/seats.mjs";
import "../../../src/cloudforest/features/table/managers/card-names.mjs";
import "../../../src/cloudforest/features/table/managers/card-presses.mjs";
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import "../../../src/cloudforest/features/tab-title/tab-title-manager.mjs";
import "../../../src/cloudforest/features/tab-title/tab-title-adapter.mjs";
import { copySourceTree } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import {
	cpSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { before, describe, it } from "node:test";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";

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
function substitute(tree, changes) {
	for (const [key, value] of Object.entries(changes)) {
		if (typeof value === "string") tree[key] = value;
		else substitute(tree[key], value);
	}
}
const textOf = (markup) =>
	[...listMarkupNodes(parseHtml(markup))]
		.filter((n) => n.type === "text")
		.map((n) => n.text)
		.join("");
const noop = () => {};
function element() {
	return {
		dataset: {},
		children: [],
		classList: {
			toggle(key, on) {
				this[key] = on;
			},
		},
		get textContent() {
			return this.children
				.map((c) => (typeof c === "object" ? c.textContent : String(c)))
				.join("");
		},
		set textContent(text) {
			this.children = [String(text)];
		},
		replaceChildren(...parts) {
			this.children = parts;
		},
		append(...parts) {
			this.children.push(...parts);
		},
		appendChild(part) {
			this.children.push(part);
		},
	};
}
describe("Forest renders the locale in page templates and during play", () => {
	let pages, parts, readSiteWord, words;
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
			copySourceTree(root, [
				"src/shared",
				"src/cloudforest",
				"data/cloudforest",
			]);
			writeFixtureSiteRegistry(root, { includeAllSites: true });
			for (const [group, changes] of Object.entries(translations)) {
				const path = buildSourceFileReader(root).resolvePhysicalFile(
					join(
						app,
						"locales",
						({ act: "action", gamedescription: "game-description" }[group] ??
							group) + ".mjs",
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
			const { startPageInputs } = await import(
				pathToFileURL(
					buildSourceFileReader(root).locate(
						join(app, "build/page-inputs.mjs"),
					),
				)
			);
			startPageInputs();
			pages = page.buildPages({ pageAssets: PAGE_ASSETS });
			parts = page.buildParts(PAGE_ASSETS);
			words = {
				...JSON.parse(pages["index.html"].match(/id="words">([^<]+)/)[1]),
				...parts.table.words,
			};
		} finally {
			rmSync(root, { recursive: true });
		}
	});
	it("no question kind is printed on the play cards of the rules pages", () => {
		for (const file of [
			"rules-last-card.html",
			"rules-ladder.html",
			"rules-collect.html",
		])
			assert.doesNotMatch(pages[file], /data-label="kind\./);
	});
	function runtime(extra = {}) {
		const pageDocument = {
			getElementById: () => ({ textContent: JSON.stringify(words) }),
			createElement: element,
			createTextNode: (s) => s,
			addEventListener: noop,
		};
		const state = {
			pageDocument,
			STATE_RIGHT: "right",
			selectElements: () => [],
			DATA_LABEL: "label",
			...extra,
		};
		runForestModules(["adapters/script-words.mjs"], "", state);
		return state;
	}
	it("uses the same tab title format on the rules pages, setup and end screens", () => {
		assert.match(
			pages["rules-ladder.html"],
			/<title>Cloud Forest \/ [^<]+<\/title>/,
		);
		let updateTabTitle;
		const state = runtime({
			main: { dataset: { screen: "setup" } },
			setupDialogElement: { dataset: {} },
			MutationObserver: class {
				constructor(update) {
					updateTabTitle = update;
				}
				observe() {}
			},
		});
		runForestModules(
			[
				"features/tab-title/tab-title-manager.mjs",
				"features/tab-title/tab-title-adapter.mjs",
			],
			"",
			state,
		);
		assert.equal(state.pageDocument.title, "Cloud Forest / Choose a game");
		state.main.dataset.screen = "end";
		state.end = { dataset: { game: "last-card" } };
		state.words["game.last-card"] = { one: "Last card" };
		updateTabTitle();
		assert.equal(state.pageDocument.title, "Cloud Forest / Last card");
	});
	it("keeps the lost-effect explanation and leaves the draw count to the table", async () => {
		const { buildLastCardBoardPresentation: renderLastCardBoard } =
			await import(
				"../../../src/cloudforest/features/table/managers/game-board-presentation.mjs"
			);
		const word = runtime().formatWord;
		const q = { placeId: "one", handEffect: 2, seats: ["1"] };
		const { question } = renderLastCardBoard({
			tablePosition: {
				question: q,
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
		assert.match(question, /The card’s effect is lost/);
		assert.doesNotMatch(question, /takes 2 cards/);
	});
	it("uses the translated Ladder goal", () => {
		assert.match(textOf(pages["rules-ladder.html"]), /Step by step\./);
	});

	it("renders the selected animal labels and the spoken card without reading a filename as a word", () => {
		assert.match(
			textOf(parts.table.board),
			/\[seen as masked\]Friday Deployer/,
		);
		const state = runtime({
			table: { addEventListener: noop },
			bindPageLayerCloser: noop,
			bindPageMainAction: noop,
			findElement: (selector) => ({
				textContent: selector === ".rank" ? "Q" : "Storage",
			}),
		});
		runForestModules(
			[
				"features/table/managers/card-names.mjs",
				"features/table/managers/card-presses.mjs",
				"features/table/managers/creature-motion.mjs",
			],
			"",
			state,
		);
		assert.equal(
			state.formatCardName({ matches: () => false, dataset: { kind: "how" } }),
			"Storage (Q / How it works)",
		);
		const portrait = element(),
			first = element(),
			plate = element();
		first.textContent = "River";
		portrait.parentElement = plate;
		Object.assign(state, {
			findElement: () => portrait,
			selectElements: () => [first],
			SEAT_ANIMAL_NAME: "animal",
			SEAT_NAME: "name",
		});
		runForestModules(
			["features/table/managers/seats.mjs", "shared/seat-places.mjs"],
			"",
			state,
		);
		state.paintPortraitNames(plate, ["raccoon"]);
		assert.equal(plate.textContent, " [masked]River");
		assert.throws(
			() => state.paintPortraitNames(plate, ["unknown"]),
			/review\.animals\.unknown/,
		);
	});
	it("keeps a digit-free place translation and reorders the score pairs", () => {
		const state = runtime();
		runForestModules(
			["features/table/managers/seats.mjs", "shared/seat-places.mjs"],
			"",
			state,
		);
		assert.equal(state.formatPlaceLabel(1, false), "place gold");
		assert.equal(state.formatPlaceLabel(2, false), "place silver");
		const score = element();
		const RIGHT_ANSWERS = 4;
		state.paintScoreLine(score, { cardsLeft: 0, right: RIGHT_ANSWERS });
		assert.equal(score.textContent, "4 right / 0 cards left");
		assert.equal(score.children[1].className, "visually-hidden");
	});
	it("formats each named source, Flash verdict and points with their slots in locale order", async () => {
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
		const draw = (table) =>
			buildBoardView({
				table,
				areaNames: { one: "Storage" },
				flashWorth: () => FLASH_POINTS,
				cards: new Map([[card.id, card]]),
				actions: [
					{ type: "mark", outcome: "right" },
					{ type: "mark", outcome: "wrong" },
				],
				names: { 1: "A & B" },
				formatWord: runtime().formatWord,
				escape: formatHtmlText,
				render: renderFlashBoard,
			});
		const marks = draw({
			...table,
			question: { ...table.question, judged: false },
		}).question.actions;
		const answer = draw(table).question.body;
		assert.match(marks, />Missed<.*>Right</);
		assert.match(textOf(answer), /10 points/);
		assert.match(answer, /aria-label="Cloud Soup — Amazon S3/);
		assert.match(answer, /aria-label="AWS page — AWS Backup Vault Lock/);
	});
	for (const [actor, name, count] of [
		["one", "Rowan", 1],
		["two", "Willow", 2],
	]) {
		it(
			"keeps " + name + "’s draw receipt while a playable card has focus",
			() => {
				const prompt = element();
				const state = runtime({
					findElement: () => prompt,
					table: {},
					questionWindow: {},
					reviewing: false,
					HAND_CARD_ITEM: "li",
					GAME: { ladder: "ladder" },
					buildBoardNames: () => ({ one: "Rowan", two: "Willow" }),
					findActor: () => ({ dataset: { seat: actor } }),
					tableScene: {
						owl: {
							key: "choose",
							index: 0,
							fields: { seat: actor, focusedCard: "ace" },
						},
						plates: { [actor]: { keys: [0] } },
					},
					readScheduledGames: () => ({
						ladderWeight: () => LADDER_CARD_WEIGHT,
					}),
					gameData: {
						shared: {
							owlVariants: { choose: ["{name} Choose a card. {detail}"] },
						},
					},
				});
				runForestModules(["features/table/managers/owl-prompt.mjs"], "", state);
				const t = {
					game: "ladder",
					covers: [],
					ladder: {},
					takenThisTurn: count,
					rules: { game: {} },
					cardPlaces: { ace: {} },
					owl: { state: { key: "choose", index: 0, fields: { seat: actor } } },
				};
				const focused = {
					closest: () => ({ closest: () => ({ dataset: { card: "ace" } }) }),
				};
				state.paintTableOwl(t, [{ type: "play", id: "ace" }], "focus", focused);
				assert.match(
					prompt.textContent,
					new RegExp("^" + name + " Choose a card"),
				);
				assert.match(
					prompt.textContent,
					/This card moves you 3 rungs\. Rung 0\./,
				);
				assert.match(
					prompt.textContent,
					new RegExp("You drew " + count + " cards? to find a play"),
				);
			},
		);
	}

	it("names the missing locale key at the build and page boundaries", () => {
		assert.throws(() => readSiteWord("absent.word"), /absent\.word/);
		assert.throws(() => runtime().formatWord("absent.word"), /absent\.word/);
	});
});
