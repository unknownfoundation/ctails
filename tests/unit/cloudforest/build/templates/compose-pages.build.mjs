// Forest's review addresses and presses, from the page builder and its browser feature entry points.
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import { readPageRegistry } from "../../../../../src/shared/build/read-page-registry.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { BUNDLE_SETTINGS } from "../../../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../../../src/shared/build/places.mjs";
import { describe, it } from "node:test";
import { runForestModules } from "../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../src/cloudforest/features/setup/managers/address-opening.mjs";
import "../../../../../src/cloudforest/adapters/parts.mjs";
import "../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import "../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import {
	buildPages,
	buildParts,
} from "../../../../../src/cloudforest/build/templates/compose-pages.mjs";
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
	readAncestors,
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../src/shared/build/html.mjs";
import { listStylesheetSourcePaths } from "../../../../../scripts/shared/delivery/build-stylesheet-bundle.mjs";
import { fileURLToPath } from "node:url";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { readSceneList } from "../../../../browser/shared/scene-list.mjs";
import { buildSetupFixture } from "../../../../support/cloudforest/setup-address-fixture.mjs";

startPageInputs();
const root = new URL("../../../../../", import.meta.url);
const read = (path) => readFileSync(resolveSourceUrl(path), "utf8");
const base = "src/cloudforest/";
const manifest = readSiteBuild(
	"cloudforest",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
);
const html = buildPages({ pageAssets: PAGE_ASSETS });
const chunks = buildParts(PAGE_ASSETS);
const gameData = JSON.parse(
	html["index.html"].split('id="game-data">')[1].split("</script>")[0],
);
const noop = () => {};
const registry = readPageRegistry(base + "page-registry.mjs", read);
const index = registry.pages["cloudforest/index.html"];
const params = Object.fromEntries(
	Object.keys(index.params).map((key) => [key, key]),
);

const setup = buildSetupFixture({ params, noop, gameData, chunks });
describe("Forest pages", () => {
	it("F023 heads a rules page with the game's name and one Back link to the catalogue", () => {
		for (const game of ["last-card", "ladder", "collect", "flash"]) {
			const head = html["rules-" + game + ".html"]
				.split('<header class="sheet-head">')[1]
				.split("</header>")[0];
			const parts = [...listMarkupNodes(parseHtml(head))];
			const title = parts.find((node) => node.name === "h1");
			assert.equal(title?.attributes["data-label"], "game." + game, game);
			const links = parts.filter((node) => node.name === "a");
			assert.deepEqual(
				links.map((link) => [
					link.attributes.href,
					readTextContent(link).trim(),
				]),
				[["index.html", "Back"]],
				game,
			);
			assert.doesNotMatch(
				head,
				/class="masthead-block"|class="masthead"/,
				game,
			);
		}
	});

	it("lets the catalogue logo replay and keeps the small table masthead plain", () => {
		const logoOf = (markup, kind) =>
			[...listMarkupNodes(parseHtml(markup))].find(
				(node) =>
					node.attributes?.class?.split(" ").includes("masthead-logo") &&
					readAncestors(node).some((parent) =>
						parent.attributes?.class?.split(" ").includes(kind),
					),
			);
		const catalogue = logoOf(html["index.html"], "masthead-large");
		assert.ok(Object.hasOwn(catalogue.attributes, "data-animated-press"));
		assert.equal(catalogue.parent.name, "h1");
		assert.equal(
			readAncestors(catalogue).some((parent) => parent.name === "a"),
			false,
		);
		const tableLogo = logoOf(chunks.table.board, "masthead-small");
		assert.ok(tableLogo);
		assert.equal(tableLogo.parent.name, "p");
		assert.equal(
			readAncestors(tableLogo).some(
				(parent) =>
					parent.name === "a" ||
					Object.hasOwn(parent.attributes ?? {}, "tabindex"),
			),
			false,
		);
	});

	it("FR.03 gives each game tile its setup action and a separate link to its rules page", () => {
		const catalogue = html["index.html"]
			.split('<ul class="games"')[1]
			.split("</ul>")[0];
		const order = ["last-card", "ladder", "collect", "flash"];
		assert.deepEqual(
			[...catalogue.matchAll(/<li[^>]+data-game="([^"]+)"/g)].map(
				(match) => match[1],
			),
			order,
		);
		assert.deepEqual(
			[...catalogue.matchAll(/<button[^>]+data-game="([^"]+)"/g)].map(
				(match) => match[1],
			),
			order,
		);
		assert.deepEqual(
			[
				...catalogue.matchAll(/<a class="g-rules" href="rules-([^"]+)\.html"/g),
			].map((match) => match[1]),
			order,
		);
		assert.equal([...catalogue.matchAll(/<button/g)].length, order.length);
	});

	it("carries every game name for the page script before any table part loads", () => {
		const words = JSON.parse(
			html["index.html"].split('id="words">')[1].split("</script>")[0],
		);
		assert.deepEqual(
			Object.keys(words)
				.filter((key) => key.startsWith("game."))
				.sort(),
			["collect", "flash", "ladder", "last-card"].map((game) => "game." + game),
		);
	});

	it("keeps catalogue, area and rules pages without remaining-card or remaining-game counts", () => {
		const opening = html["index.html"];
		assert.match(opening, /data-area="storage"/);
		assert.match(opening, /data-label="areas.heading"/);
		const remaining =
			/\b\d[\d,]*\s+(?:questions?|cards?|games?)\s+(?:left|remaining)\b/i;
		const renderedText = (markup) =>
			readTextContent(parseHtml(markup)).replace(/\s+/g, " ");
		assert.doesNotMatch(
			renderedText(opening),
			remaining,
			"catalogue and dialogs have no remaining counts",
		);
		for (const game of ["last-card", "ladder", "collect", "flash"]) {
			assert.match(html["rules-" + game + ".html"], /data-label="deck.cards"/);
			assert.doesNotMatch(
				renderedText(html["rules-" + game + ".html"]),
				remaining,
				game,
			);
		}
	});

	it("ships one question shell with its timer, scroll body and action footer", () => {
		const question = chunks["game-last-card"];
		assert.match(
			question.markup,
			/id="question-window" class="dialog-sheet question-window" aria-labelledby="question-heading" aria-describedby="question-turn" hidden/,
		);
		assert.match(
			question.markup,
			/class="question-body"[\s\S]*<footer class="question-actions dialog-sheet-actions dialog-sheet-foot"/,
		);
		assert.match(question.pieces.timer, /role="timer"/);
		assert.doesNotMatch(
			question.markup,
			/<[^>]+class="(?:open|back-face|question-face|to)"/,
		);
	});

	it("ships one rules page per game without a full-rules disclosure, and no rules part for the table", () => {
		assert.equal(Object.keys(gameData.offers).length, 4);
		for (const game of Object.keys(gameData.offers)) {
			const sheet = html["rules-" + game + ".html"];
			assert.ok(
				!Object.hasOwn(chunks, "rules-" + game),
				game + " still ships a rules part",
			);
			// every game reads in the same three sections
			const headings = ["game", "turn", "end"];
			for (const heading of headings)
				assert.ok(
					sheet.includes('data-label="rules.heading.' + heading + '"'),
					game + " " + heading,
				);
			assert.ok(
				!sheet.includes("The full rules"),
				game + " still has a second rule sheet",
			);
			assert.ok(!Object.hasOwn(chunks, "full-" + game), game);
		}
		assert.ok(!Object.hasOwn(chunks, "shared-rules"));
	});

	it("registers only surviving catalogue and rule reviews and records their current appearance", () => {
		assert.ok(
			registry.states.some(
				(row) => row.page === "cloudforest/rules-last-card.html",
			),
		);
		assert.ok(!registry.states.some((row) => /[?&]rules=/.test(row.state)));
		assert.ok(registry.states.some((row) => row.state === "?state=suit"));
		assert.deepEqual(
			registry.states
				.filter((row) =>
					/[?&](?:full|answered)=|[?&]state=answered\b/.test(row.state),
				)
				.map((row) => row.state),
			[],
		);
		const scenes = readSceneList("cloudforest", "presses", { required: true });
		assert.ok(
			scenes.some(
				(scene) => scene.name === "choose and answer a Ladder hand card",
			),
		);
		assert.ok(
			scenes.every((scene) =>
				scene.steps.every((step) => !/r-full/.test(step.press ?? "")),
			),
		);
		const statesDoc = readFileSync(
			new URL("../../../../../docs/cloudforest/states.md", import.meta.url),
			"utf8",
		);
		assert.match(statesDoc, /\?state=suit/);
		assert.doesNotMatch(statesDoc, /full=1|Back again|deck’s questions left/);
	});
	it("the opening head reserves table routes before the catalogue can paint", () => {
		// the head holds the screen-class installer first; the route reservation is the script that reads the saved table
		const source = [
			...html["index.html"].matchAll(/<script>([\s\S]*?)<\/script>/g),
		]
			.map((match) => match[1])
			.find((text) => text.includes("location.search"));
		const saved = "cloudforest.table-checkpoint.ladder";
		for (const [search, pointer, expected] of [
			["?state=choose", null, true],
			["?screen=end", null, true],
			["?game=collect&state=ready", null, true],
			["", saved, true],
			["", null, false],
			["?screen=setup", saved, false],
			["?step=2&game=collect", saved, false],
			["?dialog=about", saved, false],
			["", "cloudforest.game.v15.ladder", false],
		]) {
			const documentElement = { dataset: {} };
			runInNewContext(source, {
				document: { documentElement },
				location: { search },
				URLSearchParams,
				addEventListener: noop,
				window: {
					localStorage: {
						getItem: (key) =>
							key === "cloudforest.current-table-key" ? pointer : null,
					},
				},
			});
			assert.equal(
				Object.hasOwn(documentElement.dataset, "openingTable"),
				expected,
				search,
			);
		}
	});
	it("a press on the second length keeps the native selection through click and change", () => {
		const { handlers, state } = setup("step=3");
		const input = {
			name: "length",
			value: "2",
			checked: true,
			closest: () => null,
		};
		state.START = "start";
		state.lengthChoice = { unit: "deals", value: 1 };
		state.showAreasLine = () => {
			input.checked = state.lengthChoice.value === Number(input.value);
		};
		for (const fn of handlers.click ?? []) fn({ target: input });
		assert.equal(input.checked, true);
		for (const fn of handlers.change) fn({ target: input });
		assert.equal(state.lengthChoice.value, 2);
	});
	for (const [query, saved] of [
		["game=unknown&step=3", false],
		["game=unknown", true],
		["rules=1", true],
		["dialog=about", true],
		["seats=2&game=collect", true],
		["utm_source=deck", true],
		...["state", "face", "step", "areas", "height"].map((key) => [
			key + "=1",
			false,
		]),
	]) {
		it(
			"a Start from ?" +
				query +
				(saved ? " persists" : " isolates") +
				" its settings",
			() => {
				const { state, storage } = setup(query);
				state.tableSettingsStore.saveSeatNames(["Ada"]);
				assert.equal(storage.has("cloudforest.settings"), saved);
				assert.equal(state.tableSettingsStore.read().names[0], "Ada");
			},
		);
	}
	it("9.42 starting from a review keeps its checkpoint in the visit", () => {
		const table = {
			game: "flash",
			v: 18,
			tableId: "review",
			phase: "choose",
			revision: 0,
			seats: [],
			areas: [],
			answerMs: 120000,
		};
		for (const query of ["step=3", "screen=end&game=flash"]) {
			const { state, storage } = setup(query);
			const result = state.checkpointStore.start(
				{ start: () => ({ table, events: [] }) },
				{},
				{},
			);
			assert.equal(result.table, table);
			assert.equal(storage.has("cloudforest.current-table-key"), false, query);
		}
	});
	it("the first-load sheets paint the whole forest banner, and hide the table shell", () => {
		const sheets = {
			...manifest.screenStyles,
			"cloudforest.css": manifest.styles.entry,
		};
		const firstLoad = [
			...html["index.html"].matchAll(/<link rel="stylesheet" href="([^"]+)"/g),
		].flatMap(([, href]) =>
			sheets[href]
				? listStylesheetSourcePaths(
						fileURLToPath(root),
						sheets[href],
						BUNDLE_SETTINGS.tokenSuffixes,
					).slice(1)
				: [],
		);
		const css = firstLoad
			.filter((path) => path.endsWith(".css"))
			.map(read)
			.join("\n");
		for (const selector of [
			".pine-gold",
			".pine-green",
			".pine-back",
			".ln-glass",
			".ln-metal",
			".ln-shade",
			".ff1",
			".ff2",
			".ff3",
			".ff4",
			".ff5",
			".ff6",
			".mk",
		]) {
			assert.ok(css.includes("\n" + selector + " {"), selector);
		}
		assert.ok(css.includes('main[data-screen="setup"] > .table'));
		for (const game of ["last-card", "ladder", "collect", "flash"])
			assert.match(
				html["rules-" + game + ".html"],
				/rel="stylesheet" href="table.css"/,
			);
	});
	it("every image in a deferred table, rule or end still ships when the deck sheet changes", () => {
		const sources = new Set();
		function collect(part) {
			if (typeof part === "string") {
				for (const [, src] of part.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g))
					sources.add(src);
			} else if (part && typeof part === "object")
				Object.values(part).forEach(collect);
		}
		collect(chunks);
		assert.ok(sources.size > 0);
		const dir = new URL("dist/cloudforest/", root);
		assert.deepEqual(
			[...sources].filter((src) => !existsSync(new URL(src, dir))),
			[],
		);
	});
	it("every registered address shows only first-load markup while its table stylesheet is pending", async () => {
		for (const { page, state: query } of registry.states) {
			if (page !== "cloudforest/index.html") {
				assert.match(
					html[page.split("/").at(-1)],
					/rel="stylesheet" href="table.css"/,
				);
				continue;
			}
			const address = new URLSearchParams(query),
				sheets = [],
				errors = [];
			const element = {
				dataset: {},
				addEventListener: noop,
				before: (link) => sheets.push(link.href),
				querySelector: () => null,
			};
			const main = { dataset: { screen: "setup" } },
				table = { dataset: {} };
			const context = {
				address,
				main,
				table,
				resolveTableOpening: () => false,
				setup: element,
				setupDialogElement: element,
				parameterNames: params,
				seatsParameter: "seats",
				GAME_LAST_CARD: "last-card",
				ANSWERS_ALOUD: "aloud",
				GAMES: ruleBook.games,
				gameData: gameData,
				checkpointStore: { readCurrentCheckpoint: () => null },
				readPageNotices: () => ({ show: noop }),
				formatWord: (key) => key,
				findGameCard: () => element,
				STORE_NOTICE: "notice",
				startReplacementGame: noop,
				showGameStorageNotice: noop,
				showForestNotice: noop,
				soundOn: false,
				standings: noop,
				paintWrappedNames: noop,
				readChosenSetupValue: noop,
				applySeatCount: noop,
				showAboutSheet: noop,
				startLogoPressTwinkle: noop,
				scheduleMotionTask: noop,
				readMilliseconds: () => 0,
				startEntranceGrowth: noop,
				findElement: () => element,
				selectElements: () => [],
				readSetupAreas: () => [],
				loadAnswerIndex: noop,
				pageDocument: {
					getElementById: () => element,
					createElement: () => ({}),
					querySelector: () => null,
				},
				console: { error: (error) => errors.push(error.message) },
				window: {
					history: { state: null },
					CTales: {
						parts: {
							start: () => ({
								retry: async (name) => ({
									state: "ready",
									content: chunks[name],
								}),
							}),
						},
					},
				},
			};
			runForestModules(["adapters/parts.mjs"], "", context);
			context.resolveTableOpening = async ({
				gameId: _gameId,
				playView,
				screen,
			}) => {
				if (!(playView || screen === "end")) return false;
				await context.loadTableStyles();
				return true;
			};
			context.startReplacementGame = () => context.loadTableStyles();
			context.readSetupAreas = () => [];
			const opening = runForestModules(
				["features/setup/managers/address-opening.mjs"],
				"",
				context,
			);
			// Let every immediately available part resolve. The stylesheet has no load event yet.
			await new Promise((resolve) => setImmediate(resolve));
			const home =
				address.get("notice") !== "1" &&
				(!address.has("step") || address.get("step") === "1") &&
				(address.get("screen") === "setup" ||
					!["screen", "game", "state"].some((key) => address.has(key)) ||
					(address.size === 1 && ["all"].includes(address.get("game"))));
			if (home) await opening;
			assert.deepEqual(errors, [], query);
			assert.deepEqual(sheets, home ? [] : ["table.css"], query);
			assert.equal(main.dataset.screen, "setup", query);
			assert.equal(table.innerHTML, undefined, query);
			assert.equal(element.innerHTML, undefined, query);
		}
	});

	it("the page projections read local records and supplements only through content", () => {
		assert.doesNotMatch(
			read(base + "build/content/page-data.mjs"),
			/\b(?:openExport|readFileSync)\b/,
		);
		assert.doesNotMatch(
			read(base + "build/content/rules.mjs"),
			/supplements\/answer-times/,
		);
	});
	it("the setup ships only the live menu and the table has no duplicate length configuration", () => {
		assert.equal(
			readSourceRecord(read(base + "config/site.mjs")).rounds,
			undefined,
		);
		assert.equal(gameData.offers["last-card"].length, undefined);
		assert.doesNotMatch(
			JSON.stringify(gameData.offers),
			/cardsPerGame|perRound/,
		);
		assert.doesNotMatch(html["index.html"], /data-least=/);
	});
	it("the opening index restores saved IDs for every area of the generated deck", async () => {
		const { state, storage } = setup("");
		for (const { id, cards } of forest.parts) {
			storage.set(
				"cloudforest.answered." + id,
				JSON.stringify({ v: 1, ids: [cards[0].id, "retired-card"] }),
			);
		}
		await state.loadAnswerIndex();
		for (const { id, cards } of forest.parts)
			assert.deepEqual(state.answerHistory.buildAnsweredIds(id), [cards[0].id]);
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
			/starts with four seats/,
		);
	});
	it("setup holds seats and names on its first step, and on its second the answer mode first, then the length, timer and areas", () => {
		const dialog = html["index.html"].slice(
			html["index.html"].indexOf('id="set"'),
		);
		const ordered = [
			"pg1-h",
			"setup.seats",
			"setup.players",
			"pg2-h",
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
		assert.doesNotMatch(html["index.html"], /data-page-of="3"/);
	});
	it("RM.08 setup offers only one, two and three minutes in the timer controls", () => {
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
			(error) => error.message.includes(id) && /page/i.test(error.message),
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
			/config\/deck\.mjs: absent-rank/,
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
				html["rules-" + game + ".html"],
				/class="(?:nm|pre)"/,
			);
	});
	it("2.18 Start uses admission even though Last card has no length menu", async () => {
		const starts = [];
		const startGame = runForestModules(
			["features/setup/managers/start-table.mjs"],
			"\nstartGame",
			{
				readChosenSetupValue: () => "2",
				seatsParameter: "seats",
				GAME_LAST_CARD: "last-card",
				START: "start",
				pageDocument: { getElementById: () => null },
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
		);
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
		const cards = forest.parts.flatMap((part) => part.cards);
		assert.equal(places.length, 13);
		for (const { rank, first, count } of places) {
			const matching = cards.filter(
				(card) => card.suit === "what" && card.rank === rank,
			);
			assert.equal(first, matching[0]?.id ?? null);
			assert.equal(count, matching.length);
		}
	});
});
