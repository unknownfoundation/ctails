// Exercise the registered table views and their buttons with the shipped cards and persistence manager.
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { startPageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import {
	dist,
	part,
	read,
	site,
	views,
} from "../../support/cloudforest/built-board.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import "../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../src/cloudforest/features/ending/views/ending-report.mjs";
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import "../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import "../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { buildAnswerHistory } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { buildPlaces as places } from "../../../src/cloudforest/features/table/engine/table-rank.mjs";
import { buildCheckpointStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import { buildSeatsForTable } from "../../../src/cloudforest/engine/table-seats.mjs";
import { calculateLaidTiltShare } from "../../../src/cloudforest/features/table/engine/layout/laid-tilt.mjs";
import { config } from "../../../src/cloudforest/pages/page-settings.mjs";
import { lastCardGame } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import {
	resolveSelectedOffer,
	isOfferReady,
} from "../../../src/cloudforest/engine/offer.mjs";
import { forest, ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildRankedSupply } from "../../../src/cloudforest/features/table/engine/questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions as flashBoardQuestions,
	findFlashBoardSize as flashBoardSize,
	buildFlashSupply,
} from "../../../src/cloudforest/features/table/engine/games/flash-supply.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../support/cloudforest/board-game-position.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { calculateFlashPoints as flashPoints } from "../../../src/cloudforest/features/table/engine/games/flash-points.mjs";
import { flashGame as flash } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import {
	findClockwiseSeat,
	formatHandZone,
} from "../../../src/cloudforest/features/table/engine/hands.mjs";
import { formatTableClock } from "../../../src/cloudforest/features/ending/views/ending-clock.mjs";
import { OWL_SEED_OFFSET } from "../../../src/cloudforest/features/table/engine/owl.mjs";
import { resolveHandPress } from "../../../src/cloudforest/features/table/engine/hand-press.mjs";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { buildEndPrompt as endPrompt } from "../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { tableSceneFor } from "../../support/cloudforest/scene-fixture.mjs";
import {
	storeFixture,
	storedSnapshot,
} from "../../support/cloudforest/fixtures.mjs";
import { readEnding } from "../../../src/cloudforest/features/ending/views/ending-summary.mjs";
import { endReviews } from "../../../src/cloudforest/pages/end-reviews.mjs";
import { isReviewAddressMode } from "../../../src/shared/build/review-addresses.mjs";
import { answerSourceRow } from "../../../src/cloudforest/shared/source-topic.mjs";
import { renderSourceLinks } from "../../../src/shared/sources/source-links.mjs";
import {
	requireCardChoiceLabel,
	readCardSuit as cardSuit,
} from "../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";
import { resolveRulesFileName as rulesFile } from "../../../src/cloudforest/features/rules/rules.mjs";
import { finalEnginePosition } from "../../browser/cloudforest/addresses/forest.mjs";
startPageInputs();

// the worths the owners set: a card is worth its band's figure, and an ace is worth what a court card is
const SCHEDULED_ENGINE_INPUTS = {
	GAME,
	findClockwiseSeat,
	formatHandZone,
	buildRankedSupply,
	flashBoardQuestions,
	flashBoardSize,
	selectFlashBoardQuestions: flashBoardQuestions,
	findFlashBoardSize: flashBoardSize,
	buildFlashSupply,
};
// the decks a setup offers by default: the most its choice allows
const DEFAULT_DECKS = readSourceRecord(
	readFileSync(
		resolveSourceUrl("src/cloudforest/config/rules/last-card.mjs"),
		"utf8",
	),
).deckRebuildLimit;
const FLASH_WORTH = { low: 100, middle: 200, court: 300, ace: 300 };
const FLASH_BOARD_CARDS = 20;
it("every opening can render its scene from the shipped board script", () => {
	for (const [rule, query, state] of [
		[lastCardGame, "?state=choose", "choose"],
		[ladder, "game=ladder&state=choose", "choose"],
		[collect, "game=collect&state=ready", "ready"],
		[flash, "game=flash&state=pick", "pick"],
	]) {
		const { positions, fields } = part("review-" + rule.id);
		const table = Object.fromEntries(
			Object.entries(positions[query]).map(([key, index]) => [
				key,
				fields[key][index],
			]),
		);
		const engine = tableFor(rule, cards);
		const actions = engine.listLegalActions(table);
		const scene = tableSceneFor(table, actions);
		assert.equal(scene.owl.fields.seat, table.turnSeat);
		assert.deepEqual(
			Array.from(scene.controls, (row) => row.action),
			actions.filter((action) => action.type !== "clock"),
		);
		const view = draw(table, engine, cards);
		assert.equal(view.state, state, rule.id);
		for (const move of controls(viewMarkup(view)))
			assert.ok(
				scene.controls.some(
					({ action }) => JSON.stringify(action) === JSON.stringify(move),
				),
				JSON.stringify(move),
			);
	}
});
const animalParts = new Set(
	[...part("end").markup.matchAll(/id="(w-[^"]+)"/g)].map(([, id]) => id),
);
const words = {
	...JSON.parse(read("index.html").match(/id="words">([^<]+)<\/script>/)[1]),
	...part("table").words,
};
const hasWord = (key) => Object.hasOwn(words, key);
function word(key, slots = {}, n = 1) {
	assert.ok(words[key], key);
	return (
		n === 1 ? words[key].one : (words[key].many ?? words[key].one)
	).replace(/\{(\w+)\}/g, (_, k) => slots[k] ?? `{${k}}`);
}
const areas = forest.parts.map((p) => p.id);
const cards = areas.flatMap((area) => part("deck-" + area));
const collectServices = new Map(
	cards
		.filter((card) => card.hasServiceIcon)
		.map((card) => [card.service, card.page]),
);
const serviceName = (id) => collectServices.get(id)?.service;
function tableFor(game, deck) {
	return tableEngine({
		game,
		rule: ruleBook.games[game.id],
		shared: ruleBook.shared,
		cards: deck,
		areaOrder: areas,
		seeded: buildSeededRandom,
		fingerprint: forest.fingerprint,
	});
}
function draw(table, engine, deck, detail = {}) {
	const names = Object.fromEntries(
		table.seats.map((s) => [s.id, "Player " + s.id]),
	);
	return views.view({
		table,
		actions: engine.listLegalActions(table),
		cards: new Map(deck.map((c) => [c.id, c])),
		names,
		areaNames: forest.areaNames,
		flashWorth: (record) => flashPoints(record, table.rules.game),
		serviceName,
		formatWord: word,
		hasWord,
		escape: views.escape,
		render: views.render[table.game],
		detail,
	});
}
// Only a rendered button can supply a game move. Shared clock and covers enter through the session.
function collectMove(actions, table) {
	if (table.phase === "owing") return actions.find((a) => a.type === "draw");
	// a Collect seat plays a card its list can spare: neither a service of its list nor a joker, else the first
	const list = table.collect.aims[table.turnSeat];
	const plays = actions.filter((action) => action.type === "play");
	return (
		actions.find((action) => action.type === "next") ??
		plays.find(
			(action) =>
				!list.includes(table.cardPlaces[action.id].service) &&
				table.cardPlaces[action.id].kind !== "joker",
		) ??
		plays[0]
	);
}
function lastCardMove(actions, table) {
	const hand = table.zones[formatHandZone(table.turnSeat)];
	const suits = actions.filter((action) => action.type === "nameSuit");
	if (suits.length)
		return (
			suits.find((action) =>
				hand.some((id) => table.cardPlaces[id].suit === action.suit),
			) ?? suits[0]
		);
	const priorities = ["queen", "number", "ace", "jack", "joker", "king"];
	const plays = actions.filter((action) => action.type === "play");
	return (
		plays.toSorted(
			(first, second) =>
				priorities.indexOf(table.cardPlaces[first.id].kind) -
				priorities.indexOf(table.cardPlaces[second.id].kind),
		)[0] ?? actions.find((action) => action.type === "remove")
	);
}

function viewMarkup(view) {
	return (
		view.html +
		(view.question
			? view.question.header + view.question.body + view.question.actions
			: "")
	);
}
function controls(html) {
	return [...listMarkupNodes(parse(html))]
		.filter((n) => n.name === "button" && n.attributes["data-move"])
		.map((n) => JSON.parse(n.attributes["data-move"]));
}
function press(moves, t) {
	for (const type of [
		"ask",
		"play",
		"choose",
		"show",
		"mark",
		"confirm",
		"pick",
		"next",
	]) {
		const action = moves.find(
			(a) =>
				a.type === type &&
				(type !== "mark" || a.outcome === "right") &&
				(type !== "pick" || a.choice === "answer"),
		);
		if (action) return action;
	}
	assert.fail("No playable control for " + t.game + " in " + t.phase);
}
// Mount the actual start, reload and press entries. The host supplies form values, a clock
// and a paint destination. Geometry, animation, focus and sound are exercised by the browser scenes.
// the caption a painted card holds: its words are what a reader of the screen hears, and a caption put in its place says the words of the new one
function captionOf(html) {
	const node = [...listMarkupNodes(parse(html))].find(
		(member) => member.attributes?.class === "caption",
	);
	return {
		textContent: node ? readTextContent(node) : "",
		set outerHTML(markup) {
			this.textContent = readTextContent(parse(markup));
		},
	};
}
function mountBoard(
	game,
	way,
	store,
	history,
	now,
	loadHistory = async () => history,
	seatCount = 2,
	address = new URLSearchParams(),
) {
	const noop = () => {},
		fields = ["<Fox>", "Hare", "Owl", "Bear"]
			.slice(0, seatCount)
			.map((placeholder) => ({ value: "", placeholder }));
	const rows = fields.map((field, index) => ({
		field,
		animal: ["fox", "hare", "owl", "bear"][index],
	}));
	const rule = ruleBook.games[game.id];
	const selected = game === lastCardGame ? ["storage"] : areas;
	const currentOffer = resolveSelectedOffer({
		game,
		rule,
		cards,
		areas: selected,
		seats: seatCount,
		answerSeconds: ruleBook.shared.timer.chosen,
	});
	const listeners = new Map();
	function createElement(tag) {
		const node = {
			tag,
			dataset: {},
			toggleAttribute: noop,
			style: { setProperty: noop },
			classList: { contains: () => false },
			children: [],
			hasAttribute() {
				return false;
			},
			setAttribute(key, value) {
				this[key] = value;
			},
			removeAttribute: noop,
			append(child) {
				if (child === this.firstElementChild) this.children = [];
				this.children.push(child);
				child.parent = this;
			},
			set innerHTML(html) {
				this.firstElementChild = {
					html,
					caption: captionOf(html),
					remove: noop,
					dataset: {},
					append: noop,
					getAttribute: () => null,
					hasAttribute(key) {
						return key === "data-playable" && "playable" in this.dataset;
					},
				};
				this.children = [this.firstElementChild];
			},
			matches(selector) {
				return (
					(selector === ".pick" && this.className === "pick") ||
					(selector === ".suits button" && "suit" in this.dataset)
				);
			},
			closest(selector) {
				if (selector === "li" || selector === ".hand > li") return this.parent;
				if (
					["#table,#question-window", "button,a,.choice-item"].includes(
						selector,
					)
				)
					return this;
				return null;
			},
		};
		return node;
	}
	const rulesLinks = { table: {}, pause: {} };
	const runtime = {
		address,
		parameterNames: { seed: "seed" },
		tableSceneFor,
		motionBusy: false,
		animals: ruleBook.shared.portraits,
		resolveHandPress,
		formatCappedSeatName: (name) => name.trim(),
		paintEnding: renderEnding,
		isOfferReady,
		readSetupSeconds: () => 180,
		answerSecondsOf: (ms) => (ms === null ? null : ms / 1000),
		readView: viewMarkup,
		setupDialogElement: { dataset: { game: game.id } },
		currentOffer,
		lengthChoice: { unit: rule.unit, value: currentOffer.counts[0] },
		chosen: (k) => (k === "timer" ? "180" : String(seatCount)),
		readSetupDecks: () => DEFAULT_DECKS,
		readSelectedAreas: () => selected,
		isSpokenWay: () => way === "aloud",
		isKnownGame: (id) => config.games.includes(id),
		seatsParameter: "seats",
		CAPTION_SWITCH: "input[name=captions][value=on]",
		ANSWERS_ALOUD: "aloud",
		NAME_INPUT: "name",
		PLAYER_ROWS: "rows",
		DRAW_ANIMAL_IMAGE: "img",
		PAGE_HEADING: "h1",
		checkpoints: buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
		}),
		MILLISECONDS_PER_SECOND: 1000,
		findElement: (key, row) =>
			key === '[data-paused-tool="rules"]'
				? rulesLinks.pause
				: key === "input[name=captions][value=on]"
					? { checked: true }
					: key === "img"
						? { dataset: { animal: row.animal } }
						: key === ".sp"
							? null
							: key === ".caption"
								? row.firstElementChild.caption
								: key === ".service-name"
									? { setAttribute: noop }
									: key === ".card"
										? (row.firstElementChild ?? row.children[0])
										: row?.field,
		selectElements: (key) => (key === "rows" ? rows : fields),
		formatWord: word,
		hasWord,
		collectGame: collect,
		ladder,
		flash,
		lastCardGame,
		buildSeededRandom,
		places,
		buildTableEngine: tableEngine,
		buildPlaySession,
		buildSeatsForTable,
		calculateLaidTiltShare,
		applyTableLayout: noop,
		findSeatInTurn: (position) => ({ dataset: { p: position.turnSeat } }),
		savedGame: buildCheckpointStore,
		paintPhysicalCard: (row, physical) => {
			row.innerHTML = physical.id;
		},
		formatHtmlText: views.escape,
		formatSuitWord: (suit) => "suit." + suit,
		formatCardName: () => "Physical card",
		spokenCardName: (rank, kind, service) =>
			[rank, kind, service].filter(Boolean).join(" "),
		flashAreas: forest.areaNames,
		...SCHEDULED_ENGINE_INPUTS,
		narrow: { addEventListener: noop },
		reviewSetup: false,
		GAME_LAST_CARD: "last-card",
		decks: new Map(areas.map((a) => [a, cards.filter((c) => c.area === a)])),
		lostGame: null,
		populatedAreas: areas,
		gameData: {
			offers: ruleBook.games,
			areaNames: forest.areaNames,
			shared: ruleBook.shared,
			fingerprint: forest.fingerprint,
			rulesPages: Object.fromEntries(
				Object.keys(ruleBook.games).map((id) => [id, rulesFile(id)]),
			),
		},
		preferences: buildTableSettings({ store }),
		history,
		structuredClone,
		navigator: {},
		performance: { now },
		crypto: {
			getRandomValues: () => [
				game === collect ? 11 : game === lastCardGame ? 7 : 12,
			],
			randomUUID: () => "live",
		},
		hideSetup: noop,
		focusQuiet: noop,
		paintSeatLights: noop,
		readMilliseconds: () => 1000,
		loadTable: noop,
		loadBoardViews: noop,
		loadDecks: noop,
		applyPlayHistoryGuard: noop,
		startAfterRules: noop,
		loadAnswerIndex: async () => {
			runtime.history = await loadHistory();
		},
		showGameProblem: (e) => {
			throw e;
		},
		table: { dataset: {}, addEventListener: noop },
		// the table's two Rules links are given their game's page as the table opens
		pageDocument: {
			addEventListener: (type, listener) => listeners.set(type, listener),
			getElementById: (id) =>
				id === "rules-open" ? rulesLinks.table : undefined,
			createElement,
		},
		main: { dataset: { screen: "play" } },
		CARD_SEAL: ".sp",
		CARD: ".card",
		CARD_CAPTION: ".caption",
		SERVICE_NAME: ".service-name",
		CREATURE_SELECTOR: ".critter",
		DECK_STACK: ".deck",
		END_GAME: "over",
		RULES_OPEN: "rules-open",
		PAUSE_RULES: '[data-paused-tool="rules"]',
		PAUSE_END: '[data-paused-tool="end"]',
		DRAW_CARD: "draw-card",
		LEAVE_DIALOG: "#leave",
		PAUSE_ART: ".pause-art",
		PAUSE_CONTROLS: "#pause",
		CHOICE_ITEM: ".choice-item",
		SUITS_BUTTON: ".suits button",
		PICK: ".pick",
		HAND_TOGGLE: ".hand-toggle",
		HAND_CARD_ITEM: ".hand > li",
		FLASH_PLACES: ".flash-board > li",
		clearCardLifts: noop,
		play: noop,
		window: {
			CTales: { forestBoards: views },
			history: { state: null },
			addEventListener: noop,
			scrollTo: noop,
			setInterval: () => 1,
			clearInterval: noop,
		},
	};
	runtime.click = (button) =>
		listeners.get("click")({
			target: button,
			detail: 0,
			stopImmediatePropagation: noop,
			preventDefault: noop,
		});
	return runForestModules(
		[
			"features/table/managers/deferred-board-views.mjs",
			"features/table/managers/table-opening.mjs",
			"features/setup/managers/setup-draft.mjs",
			"features/setup/adapters/setup-fields.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
		],
		`
    paintPhysicalCard=(row,physical)=>{row.innerHTML=physical.id;};
    let html, ending;
    paintPlaying=async t=>{
      if(t){tableScene=tableSceneFor(t,playing.actions());playing.applyQuestionShown(t);}
      if (t?.report) ending=await paintEnding(t,buildBoardNames(t));
      else if (t) html=readView(buildBoardRender(t,playing.actions()));
    };
    ({start:()=>startPlaying(` +
			JSON.stringify(game.id) +
			`,buildSetupPosition(` +
			JSON.stringify(game.id) +
			"," +
			JSON.stringify(String(seatCount)) +
			`)),loadPlayCheckpoint:loadPlayingCheckpoint,
      clickHand(cardId) {
        const t=playing.table, id=cardId ?? t.zones['hand:'+t.turnSeat][0];
        const playable=new Map(playing.actions().filter(action=>action.id===id && ['take','pay','choose','play','remove'].includes(action.type))
          .map(action=>[id,action]));
        const li=paintHandCard(t,t.turnSeat,id,playable);
        return click(li.children.at(-1));
      },
      clickControl(attributes) {
        const button=pageDocument.createElement('button');
        if (attributes.id) button.id=attributes.id;
        if (attributes['data-move']) button.dataset.move=attributes['data-move'];
        if (attributes['data-suit']) button.dataset.suit=attributes['data-suit'];
        return click(button);
      },
      get table(){return playing.table;},get html(){return html;},get ending(){return ending;},
      applyPlayAction:({type,...fields})=>applyPlayIntent(type,fields)})
  `,
		runtime,
	);
}
function endNode(tag, className, textContent = "") {
	return {
		tag,
		className,
		textContent,
		children: [],
		dataset: {},
		style: {
			setProperty(key, value) {
				this[key] = value;
			},
		},
		classList: { add() {}, remove() {} },
		append(...nodes) {
			this.children.push(...nodes);
		},
		prepend(...nodes) {
			this.children.unshift(...nodes);
		},
		replaceChildren(...nodes) {
			this.children = nodes;
		},
		toggleAttribute(key, state) {
			this[key] = state;
		},
		setAttribute(key, value) {
			this[key] = value;
		},
		insertAdjacentHTML(_side, html) {
			this.children.push(html);
		},
	};
}

function renderEnding(
	table,
	names,
	variant,
	playingCards = new Map(cards.map((card) => [card.id, card])),
) {
	const nodes = new Map(
		[
			".end-winner",
			".end-time",
			".end-owl",
			".end-game",
			".end-places",
			".end-misses",
			".missed",
			".end-collect",
			"ul",
		].map((selector) => [selector, endNode("div", selector)]),
	);
	const end = endNode("section", "end"),
		main = { dataset: {} },
		button = endNode("a", "");
	const render = runForestModules(
		[
			"features/table/managers/owl-prompt.mjs",
			"features/ending/managers/award-timing.mjs",
			"features/ending/managers/ending.mjs",
			"features/ending/views/ending-report.mjs",
		],
		"\nendDrawings = drawings; showPlayReport",
		{
			end,
			main,
			readEnding,
			formatTableClock,
			// the end reads the scene's stumps (who stands on which, and who cheers), as the page does
			tableScene: {
				stumps: tableSceneFor(table).stumps,
				endOwl: {
					...endPrompt(table, ruleBook.shared.owlVariants),
					...(variant !== undefined && { index: variant }),
				},
			},
			OWL_SEED_OFFSET,
			seeded: buildSeededRandom,
			gameData: { shared: ruleBook.shared },
			readPlayName: (id) => names[id],
			playElement: endNode,
			pageDocument: { getElementById: () => button },
			END_AGAIN: "end-again",
			END_OTHER: "end-other",
			END_HEADING: "end-h",
			drawings: part("end").drawings,
			playingCards,
			play() {},
			readMilliseconds: (name) => (name === "--award-unit" ? 100 : 0),
			narrow: { matches: false },
			focusPlay() {},
			window: { scrollTo() {}, setTimeout() {}, clearTimeout() {} },
			findElement: (selector) => nodes.get(selector),
			formatWord: word,
			hasWord,
			readCardSuit: cardSuit,
			requireCardChoiceLabel,
			formatPlaceLabel: (place, shared) =>
				String(place) + (shared ? " shared" : ""),
			formatGameName: (id) => word("game." + id),
			answerSourceRow,
			renderSourceLinks,
			formatHtmlText: views.escape,
			GAME,
			TABLE_CARD_RECORDS: "cloudforest/deck/cards.json",
		},
	);
	return render(table, variant === undefined).then(() => ({
		nodes,
		end,
		main,
	}));
}

for (const winners of [1, 2, 4]) {
	it(
		"Flash ends with " +
			winners +
			" first-place seats under a line that names only the empty board",
		async () => {
			const cards = makeDeck(23).map((card) => ({ ...card, band: "low" }));
			const position = startBoardGame(flash, { seats: 4, cards });
			const leaders = position.table.seats
				.slice(0, winners)
				.map(({ id }) => id);
			const names = Object.fromEntries(
				position.table.seats.map(({ id }, index) => [
					id,
					["Fox", "Hare", "Owl", "Bear"][index],
				]),
			);
			for (let turn = 0; turn < 40; turn++) {
				const wins =
					turn >= 36 &&
					winners < 4 &&
					leaders.includes(position.table.turnSeat);
				position.answer(wins ? "right" : "wrong");
				position.act("next");
			}
			assert.equal(
				position.table.report.places.filter(({ place }) => place === 1).length,
				winners,
			);
			const { nodes } = await renderEnding(
				{ ...position.table, report: { ...position.table.report, misses: [] } },
				names,
				0,
			);
			// the heading names the winners; the line under it says only how the game ended, whoever shares first place
			const parts = nodes.get(".end-owl").children;
			const owl = parts.map((part) => part.alt ?? part.textContent).join("");
			assert.equal(parts.filter((part) => part.tag === "img").length, 0);
			assert.equal(owl, ruleBook.shared.owlVariants["ended.board-empty"][0]);
		},
	);
}

for (const game of [lastCardGame, collect, ladder, flash]) {
	it(
		game.id + " ships a paused question in place of its old abandon review",
		() => {
			const registry = readSourceRecord(read("pages.mjs", site));
			const gallery = part("review-" + game.id);
			assert.ok(Object.keys(gallery.positions).length);
			assert.ok(
				!Object.keys(gallery.positions).some(
					(query) => new URLSearchParams(query).get("state") === "abandon",
				),
			);
			assert.ok(
				!registry.states.some(
					(row) => new URLSearchParams(row.state).get("state") === "abandon",
				),
			);
			const paused = Object.entries(gallery.positions).find(
				([query]) => new URLSearchParams(query).get("state") === "paused",
			);
			assert.ok(paused, game.id);
			const table = Object.fromEntries(
				Object.entries(paused[1]).map(([field, index]) => [
					field,
					gallery.fields[field][index],
				]),
			);
			assert.deepEqual(table.covers, ["pause"]);
			assert.ok(table.question?.id);
			assert.ok(tableFor(game, cards).isCheckpointValid(table));
		},
	);
}

function threeSeatEnding() {
	const review = part("review-last-card");
	const stored = review.positions["?screen=end&seats=3"];
	const table = Object.fromEntries(
		Object.entries(stored).map(([field, index]) => [
			field,
			review.fields[field][index],
		]),
	);
	const names = Object.fromEntries(table.seats.map(({ id }) => [id, id]));
	return { table, names };
}

it("the three-seat review ending shows missed answers with their source links", async () => {
	const { table, names } = threeSeatEnding();
	const { nodes } = await renderEnding(table, names, 0);
	assert.equal(nodes.get(".end-misses").hidden, false);
	const rows = nodes.get(".missed").children;
	assert.ok(rows.length > 0);
	for (const row of rows) {
		const card = cards.find((card) => card.id === row.dataset.card);
		assert.ok(table.ledger.questions[card.id]);
		const miss = table.report.misses.find(
			(miss) => miss.id === card.id && miss.seat === row.dataset.seat,
		);
		assert.deepEqual(miss.reference, {
			area: card.area,
			service: card.service,
			pointers: card.rests_on,
		});
		assert.ok(table.answerCounts[row.dataset.seat].missedAnswers > 0);
		const links = [...listMarkupNodes(parse(row.children.at(-1)))].filter(
			(node) => node.name === "a",
		);
		assert.ok(links.length > 1);
		assert.ok(
			links.every(
				(link) => link.attributes.href && link.attributes.target === "_blank",
			),
		);
	}
});

it("the ending refuses an invalid AWS source from a missed card", async () => {
	const { table, names } = threeSeatEnding();
	const [miss] = table.report.misses;
	const playingCards = new Map(cards.map((card) => [card.id, card]));
	const card = playingCards.get(miss.id);
	playingCards.set(miss.id, {
		...card,
		page: { ...card.page, sources: ["file:///not-an-aws-page"] },
	});

	await assert.rejects(
		renderEnding(table, names, 0, playingCards),
		/Invalid source address file:\/\/\/not-an-aws-page/,
	);
});

it("the Last card motion review starts the table with the addressed seed", async () => {
	const [scene] = JSON.parse(
		readFileSync(
			new URL("../../browser/cloudforest/motion/scenes.json", import.meta.url),
			"utf8",
		),
	);
	assert.equal(scene.name, "Last card deals one card per seat in order");
	const address = new URLSearchParams(scene.state);
	const store = storeFixture();
	const history = buildAnswerHistory({
		areas: Object.fromEntries(
			forest.parts.map((part) => [part.id, part.cards.map((card) => card.id)]),
		),
		store,
	});
	const session = mountBoard(
		lastCardGame,
		"pick",
		store,
		history,
		() => 0,
		async () => history,
		2,
		address,
	);
	await session.start();
	assert.equal(session.table.seed, 42);
});

it("LR-10c the built Ladder script restocks a miss and restores its ordered hand", () => {
	const window = { CTales: { forestBoards: views } };
	const readGames = runForestModules(
		["features/table/managers/deferred-board-views.mjs"],
		"\nreadScheduledGames",
		{
			window,
			...SCHEDULED_ENGINE_INPUTS,
		},
	);
	const position = startBoardGame(readGames().ladder, {
		cards: makeDeck(6),
		count: 10,
		seats: 1,
	});
	const played = new Set();
	while (!position.table.rebuilds) {
		if (position.actions("draw").length) position.act("draw");
		const card = position.actions("play")[0];
		assert.ok(
			!played.has(card.id),
			"every card is new until the deck rebuilds",
		);
		played.add(card.id);
		position.answer("wrong", { id: card.id });
		position.act("next");
	}
	position.act("draw");
	const [reused] = position.actions("play");
	assert.ok(played.has(reused.id));
	assert.ok(
		position.table.ledger.questions[position.table.cardQuestions[reused.id]],
	);
	assert.equal(position.engine.isCheckpointValid(position.table), true);
});

for (const game of [lastCardGame, collect, ladder, flash])
	for (const seatCount of [2, 4]) {
		it(
			game.id +
				" renders the engine’s actual ending after a whole game for " +
				seatCount +
				" seats",
			async () => {
				const store = storeFixture();
				const history = buildAnswerHistory({
					areas: Object.fromEntries(
						forest.parts.map((part) => [
							part.id,
							part.cards.map((card) => card.id),
						]),
					),
					store,
				});
				let now = 0;
				const session = mountBoard(
					game,
					"aloud",
					store,
					history,
					() => now,
					async () => history,
					seatCount,
				);
				const suitButtons = [
					...listMarkupNodes(parse(part("table").board)),
				].filter(
					(node) => node.name === "button" && node.attributes["data-suit"],
				);
				await session.start();
				assert.equal(session.table.seats.length, seatCount);
				const engine = tableFor(game, cards);
				const names = Object.fromEntries(
					session.table.seats.map(({ id, slots }) => [
						id,
						["<Fox>", "Hare", "Owl", "Bear"][slots[0]],
					]),
				);
				for (; !session.table.report && now < 1000; now++) {
					const before = session.table;
					const buttons = [...listMarkupNodes(parse(session.html))].filter(
						(node) => node.name === "button" && node.attributes["data-move"],
					);
					const rightAnswer =
						game === lastCardGame
							? seatCount === 2 || before.completedTurns === 0
							: game === collect || before.results.length % 3 !== 0;
					const mark = rightAnswer ? "right" : "wrong";
					const button = buttons.find((node) => {
						const move = JSON.parse(node.attributes["data-move"]);
						return (
							["choose", "show", "next"].includes(move.type) ||
							(move.type === "mark" && move.outcome === mark)
						);
					});
					if (button) await session.clickControl(button.attributes);
					else if (game === collect) {
						await session.applyPlayAction(
							collectMove(engine.listLegalActions(before), before),
						);
					} else {
						const legal = engine.listLegalActions(before);
						const draw = legal.find((move) => move.type === "draw");
						const action =
							draw ??
							(game === lastCardGame
								? lastCardMove(legal, before)
								: legal.find((move) =>
										["play", "choose", "remove"].includes(move.type),
									));
						assert.ok(action, before.phase);
						// The same deck button handles Last card and Ladder.
						if (draw) await session.clickControl({ id: "draw-card" });
						else if (action.type === "nameSuit")
							await session.clickControl(
								suitButtons.find(
									(node) => node.attributes["data-suit"] === action.suit,
								).attributes,
							);
						else await session.clickHand(action.id);
					}
					assert.notEqual(session.table, before, before.phase);
				}
				const table = session.table;
				assert.ok(table.report);
				if (game === lastCardGame)
					assert.equal(
						table.report.reason,
						seatCount === 2 ? "empty-hand" : "decks-spent",
					);
				const { nodes, end, main } = session.ending;
				assert.equal(end.hidden, false);
				assert.equal(main.dataset.screen, "end");
				const groups = nodes.get(".end-places").children;
				const items = groups.flatMap((group) => group.children[0].children);
				assert.deepEqual(
					items.map((row) => ({ ...row.dataset })),
					Array.from(table.report.places, ({ seat, place, keys }) => ({
						seat,
						place,
						score: keys[0],
						animal: table.seats.find((row) => row.id === seat).animals[0],
						right: table.results.filter(
							(result) => result.seat === seat && result.outcome === "right",
						).length,
					})),
				);
				for (const item of items) {
					const { seat, animal, place, score, right } = item.dataset;
					assert.match(
						item.innerHTML,
						new RegExp('href="#w-' + animal + '-head"'),
					);
					for (const [, id] of item.innerHTML.matchAll(/href="#(w-[^"]+)"/g))
						assert.ok(animalParts.has(id), id);
					assert.equal(item.innerHTML.includes("podium-star"), place === 1);
					const values = item.children.at(-1).children;
					assert.equal(
						values.find((node) => node.className === "end-seat-name")
							.textContent,
						names[seat],
					);
					const scoreText = values.find(
						(node) => node.className === "end-seat-score",
					).textContent;
					if (game === lastCardGame)
						assert.equal(
							scoreText,
							right + (right === 1 ? " right answer" : " right answers"),
						);
					else
						assert.match(scoreText, new RegExp("(?:^| )" + score + "(?: |$)"));
					// where the score is the right answers (Last card), the totals do not count them again
					const rightTotal = values
						.find((node) => node.className === "end-seat-totals")
						.children.find((node) => node.className === "end-seat-right");
					if (game === lastCardGame) assert.equal(rightTotal, undefined);
					else assert.equal(rightTotal.textContent, right + " right");
				}
				assert.equal(
					groups.length,
					new Set(table.report.places.map((row) => row.place)).size,
				);
				assert.deepEqual(
					nodes
						.get(".missed")
						.children.map(({ dataset }) => [dataset.card, dataset.seat]),
					table.report.misses.map(({ id, seat }) => [id, seat]),
				);
				for (const miss of nodes.get(".missed").children) {
					assert.ok(
						miss.children.some((node) => node.className === "end-miss-answer"),
					);
					assert.match(miss.children.at(-1), /class="source-links"/);
				}
			},
		);
	}

describe("Forest table controls on the generated deck", () => {
	for (const [game, states] of [
		[lastCardGame, ["played", "right", "wrong", "late", "shown"]],
		[collect, ["question", "right", "wrong", "late", "shown"]],
		[ladder, ["question", "up", "down", "stay", "late", "shown"]],
		[flash, ["question", "shown", "marked", "late"]],
	]) {
		it(
			game.id +
				" keeps the question, answer and onward actions in the same sheet",
			() => {
				const gallery = part("review-" + game.id),
					deck = cards.concat(gallery.cards ?? []);
				const engine = tableFor(game, deck);
				for (const state of states) {
					const entry = Object.entries(gallery.positions).find(
						([query]) => new URLSearchParams(query).get("state") === state,
					);
					assert.ok(entry, state);
					const table = Object.fromEntries(
						Object.entries(entry[1]).map(([key, index]) => [
							key,
							gallery.fields[key][index],
						]),
					);
					const view = draw(table, engine, deck, {
						state,
						drawing: gallery.drawing,
					});
					const { page } = deck.find((card) => card.id === table.question.id);
					assert.ok(view.question, state + " has a question sheet");
					assert.ok(
						view.question.body.includes(views.escape(page.prompt.ask)),
						state + " retains the question",
					);
					assert.match(
						view.question.body,
						/<h2[^>]*id="question-heading"[^>]*tabindex="-1"/,
					);
					assert.match(view.question.actions, /<button\b/);
					assert.doesNotMatch(
						view.question.body,
						/Change until you confirm\.|class="to"|<[^>]+>\.<\//,
					);
					if (table.question.revealed) {
						assert.match(view.question.body, /Correct answer:/);
						if (page.explanation)
							assert.ok(
								view.question.body.includes(views.escape(page.explanation)),
								state + " includes the explanation",
							);
						assert.match(
							view.question.body,
							/class="source-links source-links-large"/,
						);
						if (table.question.judged) {
							assert.match(view.question.body, /class="verdict verdict-/);
							assert.doesNotMatch(view.question.body, /href="#v-(?:ok|no)"/);
						}
					}
				}
			},
		);
	}
	it("admits the shipped Storage Last card questions without a length menu", () => {
		const offer = resolveSelectedOffer({
			rule: ruleBook.games["last-card"],
			cards: part("deck-storage"),
			areas: ["storage"],
			seats: 2,
		});
		assert.deepEqual(offer.reasons, []);
		assert.deepEqual(offer.counts, []);
		assert.equal(offer.menu, undefined);
	});

	it("records a confirmed answer when another tab saves after the opening storage probe", async () => {
		const store = storeFixture();
		const history = buildAnswerHistory({
			areas: Object.fromEntries(
				forest.parts.map(({ id, cards }) => [id, cards.map((card) => card.id)]),
			),
			store,
		});
		const now = () => 0;
		let supplyHistory;
		const ready = new Promise((resolve) => {
			supplyHistory = resolve;
		});
		const restored = mountBoard(
			ladder,
			"aloud",
			store,
			undefined,
			now,
			() => ready,
		);
		assert.equal(store.getItem("cloudforest.current-table-key"), null);

		const other = mountBoard(ladder, "aloud", store, history, now);
		await other.start();
		const engine = tableFor(ladder, cards);
		await other.applyPlayAction(
			engine
				.listLegalActions(other.table)
				.find((action) => action.type === "play"),
		);
		const id = other.table.question.id;
		const area = cards.find((card) => card.id === id).area;

		const opening = restored.loadPlayCheckpoint();
		supplyHistory(history);
		assert.equal(await opening, true);
		await restored.applyPlayAction({ type: "resume" });
		await restored.applyPlayAction({ type: "show" });
		await restored.applyPlayAction({ type: "mark", outcome: "right" });
		assert.deepEqual(history.readAnsweredIds(area), [id]);
	});
	it("ships each icon a dealt card or service control can show", () => {
		const sources = new Set(
			cards.flatMap((c) =>
				[...listMarkupNodes(parse(c.face + c.page.tile))]
					.filter((n) => n.name === "img")
					.map((n) => n.attributes.src),
			),
		);
		assert.ok(sources.size);
		for (const src of sources) assert.ok(existsSync(new URL(src, dist)), src);
	});
	it("keeps artwork on the small card and drops the former window artwork field", () => {
		assert.ok(cards.some((card) => card.face.includes('class="field"')));
		assert.ok(cards.every((card) => !Object.hasOwn(card, "art")));
	});

	it("opens Ladder and Collect questions with choices and Choose, the setup's word, and without the removed lines", () => {
		for (const game of [ladder, collect]) {
			const group = part("review-" + game.id);
			const indices = group.positions["game=" + game.id + "&state=question"];
			const table = Object.fromEntries(
				Object.entries(indices).map(([key, index]) => [
					key,
					group.fields[key][index],
				]),
			);
			const question = viewMarkup(draw(table, tableFor(game, cards), cards));
			assert.match(question, /class="[^"]*choice-item/);
			assert.match(question, />Choose<\/span><\/button>/);
			assert.match(question, /disabled aria-disabled="true"><span>Choose/);
			assert.doesNotMatch(
				question,
				/Pick one, then confirm\.|See the ladders|asked by|class="hint"/,
			);
			if (game === collect) assert.doesNotMatch(question, /class="to"/);
		}
	});
	it("the delegated Ladder hand control opens the chosen question immediately", async () => {
		const store = storeFixture();
		const history = buildAnswerHistory({
			areas: Object.fromEntries(
				forest.parts.map((part) => [
					part.id,
					part.cards.map((card) => card.id),
				]),
			),
			store,
		});
		const session = mountBoard(ladder, "pick", store, history, () => 0);
		await session.start();
		const { table } = session;
		const id = table.zones["hand:" + table.turnSeat][0];
		await session.clickHand();
		assert.equal(session.table.question?.placeId, id);
		assert.match(session.html, /id="question-heading"/);
		assert.match(session.html, />Choose<\/span><\/button>/);
	});

	it("replays the last move of a saved game whose clock stopped at the checkpoint", () => {
		const engine = tableFor(flash, cards);
		const draft = {
			game: "flash",
			seats: [{ id: "1", slots: [0], animals: ["fox"] }],
			way: "aloud",
			length: { unit: "cards", value: 20 },
			answerSeconds: ruleBook.shared.timer.chosen,
			areas,
		};
		let { table } = engine.start(draft, {
			seed: 17,
			tableId: "replay",
			now: 0,
		});
		while (!table.report) {
			const action = press(engine.listLegalActions(table), table);
			const before = table;
			({ table } = engine.applyTableAction(table, {
				...action,
				tableId: table.tableId,
				revision: table.revision,
				now: 1,
			}));
			assert.notEqual(table, before, "each played move advances the table");
			if (table.report) {
				const held = { ...before, runningSince: null };
				assert.deepEqual(
					finalEnginePosition(held, action).report.places,
					table.report.places,
				);
			}
		}
	});

	it("Collect names the card it asks, by its service and how hard it asks, and its icon face by the service", () => {
		const { fields, positions } = part("review-collect");
		const table = Object.fromEntries(
			Object.entries(positions["game=collect&state=question"]).map(
				([key, index]) => [key, fields[key][index]],
			),
		);
		const engine = tableFor(collect, cards);
		const view = draw(table, engine, cards);
		const asked = table.cardPlaces[table.question.placeId];
		assert.match(
			view.question.header,
			new RegExp(views.escape(serviceName(asked.service))),
		);
		assert.doesNotMatch(view.question.header, /Hidden/i);
		const place = Object.values(table.cardPlaces).find(
			(place) => place.service,
		);
		const face = views.renderCollectFace(place, {
			service: collectServices.get(place.service),
			formatWord: word,
			formatSuitWord: (suit) => "suit." + suit,
			escape: views.escape,
		});
		assert.match(face, /data-caption="service"/);
		assert.match(
			face,
			new RegExp(
				'aria-label="[^"]*' + views.escape(serviceName(place.service)),
			),
		);
	});

	it("A9 offers a question only after a picked or spoken verdict", () => {
		const { fields, positions } = part("review-last-card");
		const engine = tableFor(lastCardGame, cards);
		for (const [state, place] of [
			["played", null],
			["shown&answers=aloud", null],
			["wrong", "wrong"],
			["right", "right"],
			["right&answers=aloud", "spoken"],
		]) {
			const table = Object.fromEntries(
				Object.entries(positions["?state=" + state]).map(([key, index]) => [
					key,
					fields[key][index],
				]),
			);
			const html = draw(table, engine, cards).question.body;
			const links = [...listMarkupNodes(parse(html))].filter(
				(node) =>
					node.name === "a" &&
					Object.hasOwn(node.attributes, "data-web-search"),
			);
			assert.equal(links.length, Number(place !== null), state);
			if (!place) continue;
			assert.equal(links[0].attributes["data-web-search"], "answer");
			const question = new URL(links[0].attributes.href).searchParams.get("q");
			const card = cards.find((card) => card.id === table.question.id);
			assert.ok(question.includes(card.page.prompt.ask), state);
			const follows = {
				wrong: /I picked .+\. Why does the correct answer fit/,
				right: /Answer: [^.]+\. Which clue confirms/,
				spoken: /Which clue supports the answer I gave aloud/,
			};
			assert.match(question, follows[place]);
		}
	});

	it("keeps twenty Flash slots in place and puts just Right and Missed in the pinned actions", () => {
		const { fields, positions } = part("review-flash");
		const table = Object.fromEntries(
			Object.entries(positions["game=flash&state=shown"]).map(
				([key, index]) => [key, fields[key][index]],
			),
		);
		const view = draw(table, tableFor(flash, cards), cards);
		assert.doesNotMatch(view.question.body, /data-vote|data-g-go="settle"/);
		assert.match(view.question.body, /class="ans answer-line"/);
		assert.deepEqual(
			controls(view.question.actions).map((move) => [move.type, move.outcome]),
			[
				["mark", "wrong"],
				["mark", "right"],
			],
		);
		assert.deepEqual(
			[...listMarkupNodes(parse(view.question.actions))]
				.filter((node) => node.name === "button")
				.map(readTextContent),
			["Missed", "Right"],
		);
		assert.equal(
			[...listMarkupNodes(parse(view.html))].filter(
				(node) => node.name === "li",
			).length,
			20,
		);
	});

	it("lays every Flash place as the card every game plays with, worth what the engine says, and turns an asked card in its place", () => {
		const { fields, positions } = part("review-flash");
		const load = (query) =>
			Object.fromEntries(
				Object.entries(positions[query]).map(([key, index]) => [
					key,
					fields[key][index],
				]),
			);
		const opening = load("game=flash&state=pick"),
			settled = load("game=flash&seats=1&state=marked");
		const engine = tableFor(flash, cards);
		const view = draw(opening, engine, cards);
		const places = (html) =>
			[...listMarkupNodes(parse(html))].filter((node) => node.name === "li");
		const readCardOf = (place) =>
			[...listMarkupNodes(place)].find((node) =>
				node.attributes?.class?.split(" ").includes("card"),
			);
		const textIn = (node) =>
			[...listMarkupNodes(node)]
				.filter((child) => child.type === "text")
				.map((child) => child.text)
				.join("");
		assert.equal(controls(view.html).length, FLASH_BOARD_CARDS);
		assert.equal(places(view.html).length, FLASH_BOARD_CARDS);
		for (const [index, place] of places(view.html).entries()) {
			const record = cards.find(
				(record) => record.id === opening.flash.questions[index],
			);
			const face = readCardOf(place);
			assert.equal(place.attributes["data-record-id"], record.id);
			assert.equal(face?.attributes["data-id"], undefined);
			const corner = [...listMarkupNodes(face)].find(
				(node) => node.attributes?.class === "rk worth",
			);
			assert.equal(textIn(corner), String(FLASH_WORTH[record.band]), record.id);
			assert.equal(
				textIn(
					[...listMarkupNodes(face)].find(
						(node) => node.attributes?.class === "caption",
					),
				),
				forest.areaNames[record.area],
				record.id,
			);
			assert.match(
				place.children[0].attributes["aria-label"],
				new RegExp("^" + FLASH_WORTH[record.band] + " points, "),
				record.id,
			);
		}
		assert.doesNotMatch(
			view.html,
			/flash-area|flash-points|flash-unit|service-name|<img/,
		);
		assert.deepEqual(opening.flash.slots, {});
		for (const id of opening.flash.questions)
			assert.ok(
				!view.html.includes(
					views.escape(cards.find((card) => card.id === id).page.prompt.ask),
				),
			);
		const after = draw(settled, engine, cards);
		const spent = places(after.html).filter(
			(place) => "data-answered" in place.attributes,
		);
		assert.deepEqual(
			places(after.html).map((place) => place.attributes["data-card"]),
			places(view.html).map((place) => place.attributes["data-card"]),
			"the same places in the same order",
		);
		assert.equal(spent.length, 1);
		assert.equal(spent[0].attributes["data-card"], settled.question.slotId);
		assert.ok(!readCardOf(spent[0]), "an asked card shows no face");
		assert.ok(
			[...listMarkupNodes(spent[0])].some(
				(node) => node.attributes?.class === "cb",
			),
			"an asked card lies turned",
		);
		assert.equal(
			controls(after.html).length,
			0,
			"a card on the board is pressed only while it can be picked",
		);
	});

	it("keeps the Ladder verdict in its question window while the plate carries the rung", () => {
		const { fields, positions } = part("review-ladder");
		const table = Object.fromEntries(
			Object.entries(positions["game=ladder&state=up"]).map(([key, index]) => [
				key,
				fields[key][index],
			]),
		);
		const view = draw(table, tableFor(ladder, cards), cards);
		assert.equal(view.html, "");
		assert.equal(view.state, "up");
		assert.ok(view.question);
	});

	it("Ladder can answer two choices in the shared window without a rank strip", () => {
		const original = cards.find(
			(card) => card.id === "amazon-api-gateway/limit-1#component-to-job",
		);
		const record = {
			...original,
			choiceVersion: 2,
			right: ["answer", "second-answer"],
			choiceLabels: {
				...original.choiceLabels,
				answer: "First correct choice",
				"second-answer": "Second correct choice",
			},
		};
		const deck = cards.filter(
			(card) =>
				card.area === record.area &&
				card.id !== record.id &&
				!card.rests_on.some(
					(pointer) =>
						record.rests_on.includes(pointer) || card.band === record.band,
				),
		);
		const engine = tableFor(ladder, [record, ...deck]);
		const seats = [{ id: "1", slots: [0], animals: ["fox"] }];
		let table;
		let choose;
		for (let seed = 0; seed < 32 && !choose; seed++) {
			({ table } = engine.start(
				{
					game: "ladder",
					seats,
					areas: [record.area],
					way: "pick",
					answerSeconds: 120,
					height: 5,
				},
				{ tableId: "mixed", seed, now: 0 },
			));
			choose = engine
				.listLegalActions(table)
				.find(
					(action) =>
						action.type === "play" &&
						table.rules.game.answerBandsByType[
							table.cardPlaces[action.id].type
						].includes(record.band),
				);
		}
		assert.ok(choose);
		const advance = (action) => {
			table = engine.applyTableAction(table, {
				...action,
				tableId: table.tableId,
				revision: table.revision,
				now: 0,
			}).table;
		};
		advance(choose);
		assert.equal(table.question.id, record.id);
		const selected = table.cardPlaces[choose.id];
		const { question } = draw(table, engine, [record, ...deck]);
		assert.equal(question.suit, selected.suit);
		assert.equal(question.header, "");
		assert.match(question.body, /First correct choice/);
		assert.match(question.body, /Second correct choice/);
		for (const choice of record.right)
			advance(
				engine
					.listLegalActions(table)
					.find((action) => action.type === "pick" && action.choice === choice),
			);
		advance(
			engine
				.listLegalActions(table)
				.find((action) => action.type === "confirm"),
		);
		assert.equal(table.results.at(-1).outcome, "right");
		assert.equal(table.results.at(-1).kind, selected.kind);
		const shown = draw(table, engine, [record, ...deck]).question.body;
		assert.match(
			shown,
			/class="ans answer-line".*First correct choice.*Second correct choice/,
		);
	});

	it("Spoken Ladder puts the collective Right and Missed verdicts in the footer.", () => {
		const { fields, positions } = part("review-ladder");
		const ref = Object.entries(positions).find(([key]) => {
			const params = new URLSearchParams(key);
			return (
				params.get("state") === "shown" && params.get("answers") === "aloud"
			);
		})[1];
		const table = Object.fromEntries(
			Object.entries(ref).map(([key, index]) => [key, fields[key][index]]),
		);
		const view = draw(table, tableFor(ladder, cards), cards);
		assert.deepEqual(
			[...listMarkupNodes(parse(view.question.actions))]
				.filter((node) => node.name === "button")
				.map(readTextContent),
			["Missed", "Right"],
		);
	});
	for (const game of [collect, ladder, flash])
		for (const way of ruleBook.games[game.id].ways) {
			it(
				game.id +
					" plays " +
					way +
					" through a covered question, reload and the last score",
				async () => {
					const store = storeFixture();
					const history = buildAnswerHistory({
						areas: Object.fromEntries(
							forest.parts.map((p) => [p.id, p.cards.map((c) => c.id)]),
						),
						store,
					});
					let clock = 0,
						restored = false,
						partial = false;
					const open = () => mountBoard(game, way, store, history, () => clock);
					let session = open();
					await session.start();
					const started = session.table;
					const initial = storedSnapshot(store);
					assert.equal(initial.tableId, started.tableId);
					for (let i = 0; !session.table.endReason && i < 1000; i++) {
						const t = session.table;
						if (!restored && t.question && !t.question.revealed) {
							await session.applyPlayAction({ type: "hide" });
							clock += 90000;
							await session.applyPlayAction({ type: "visible" });
							const checkpoint = storedSnapshot(store);
							assert.equal(checkpoint.tableId, t.tableId);
							assert.equal(checkpoint.question.id, t.question.id);
							assert.ok(checkpoint.revision > initial.revision);
							session = open();
							await session.loadPlayCheckpoint();
							assert.deepEqual(session.table.covers, ["pause"]);
							assert.deepEqual(session.table.question, t.question);
							assert.deepEqual(session.table.zones, t.zones);
							assert.equal(session.table.answerLeftMs, t.answerLeftMs);
							await session.applyPlayAction({ type: "resume" });
							clock += t.answerLeftMs;
							await session.applyPlayAction({ type: "clock" });
							assert.equal(session.table.results.at(-1).outcome, "late");
							restored = true;
						} else {
							const legal = tableFor(game, cards).listLegalActions(t);
							const gameAction =
								game === collect && ["ready", "owing"].includes(t.phase)
									? collectMove(legal, t)
									: game === ladder && t.phase === "choose"
										? legal.find((move) => move.type === "play")
										: null;
							const answer =
								t.question &&
								cards.find((card) => card.id === t.question.id)?.right;
							const action =
								gameAction ??
								legal.find(
									(move) =>
										move.type === "pick" &&
										answer?.includes(move.choice) &&
										!t.question.picks.includes(move.choice),
								) ??
								press(controls(session.html), t);
							if (action.type === "draw")
								await session.clickControl({ id: "draw-card" });
							else await session.applyPlayAction(action);
							// Reload after a selection or spoken reveal, or after Collect plays its card.
							if (
								!partial &&
								((game === flash && ["pick", "show"].includes(action.type)) ||
									(game === collect && action.type === "play") ||
									(game === ladder && ["pick", "show"].includes(action.type)))
							) {
								const before = session.table;
								session = open();
								await session.loadPlayCheckpoint();
								for (const key of [
									"question",
									"flash",
									"collect",
									"ladder",
									"turnSeat",
								])
									assert.deepEqual(session.table[key], before[key]);
								await session.applyPlayAction({ type: "resume" });
								partial = true;
							}
						}
					}
					assert.ok(restored && partial);
					const t = session.table;
					assert.ok(t.report);
					const actual = structuredClone(t.report.places).map(
						({ seat, place, keys }) => [seat, place, keys[0]],
					);
					if (game === ladder) {
						assert.equal(t.report.reason, "top");
						assert.equal(actual[0][1], 1);
						assert.equal(actual[0][2], 5);
						assert.ok(actual[1][2] < 5);
					} else if (game === flash) {
						const points = FLASH_WORTH;
						const scores = Object.fromEntries(t.seats.map(({ id }) => [id, 0]));
						for (const row of t.results.slice(1))
							scores[row.seat] +=
								points[cards.find((card) => card.id === row.id).band];
						assert.deepEqual(
							actual.map(([seat, , score]) => [seat, score]),
							Object.entries(scores).sort((a, b) => b[1] - a[1]),
						);
						assert.deepEqual(
							actual.map(([, place, _score]) => place),
							actual.map(
								([, , score]) =>
									Object.values(scores).filter((other) => other > score)
										.length + 1,
							),
						);
					} else assert.equal(t.report.reason, "list-met");
					assert.ok(t.report.misses.length);
					assert.equal(storedSnapshot(store), null);
					assert.ok(areas.some((area) => history.readAnsweredIds(area).length));
				},
			);
		}
	for (const game of [collect, ladder, flash]) {
		it(
			game.id + " names the service and each AWS topic in its source links",
			() => {
				const group = part("review-" + game.id),
					deck = cards;
				const engine = tableFor(game, deck);
				const state = { collect: "right", ladder: "up", flash: "shown" }[
					game.id
				];
				const refs = group.positions["game=" + game.id + "&state=" + state];
				const table = Object.fromEntries(
					Object.entries(refs).map(([k, i]) => [k, group.fields[k][i]]),
				);
				const view = draw(table, engine, deck, {
					state,
					drawing: group.drawing,
				});
				const links = [...listMarkupNodes(parse(viewMarkup(view)))].filter(
					(n) => n.name === "a" && n.attributes.target === "_blank",
				);
				const webSearches = links.filter((node) =>
					Object.hasOwn(node.attributes, "data-web-search"),
				);
				assert.deepEqual(
					webSearches,
					table.question.judged ? [links.at(-1)] : [],
				);
				const anchors = links.filter(
					(node) => !Object.hasOwn(node.attributes, "data-web-search"),
				);
				const { page } = deck.find((c) => c.id === table.question.id);
				assert.ok(page.soup.length);
				assert.deepEqual(
					anchors.map((n) => n.attributes.href),
					[page.soup[0], ...page.sources],
				);
				for (const link of anchors) {
					const label = [...listMarkupNodes(link)]
						.filter((n) => n.type === "text")
						.map((n) => n.text)
						.join("");
					if (page.soup.includes(link.attributes.href))
						assert.equal(label, "Cloud Soup");
					else assert.equal(label, "AWS page");
				}
			},
		);
		it(
			game.id + " opens every registered review from its shipped checkpoint",
			() => {
				const gallery = part("review-" + game.id),
					deck = cards,
					engine = tableFor(game, deck);
				// the build registers the page's states and, on a review build, every end of the matrix (build.mjs)
				const ends = endReviews
					.filter((row) => row.game === game.id)
					.map(({ state }) => ({ page: "cloudforest/index.html", state }));
				const rows = [
					...readSourceRecord(read("pages.mjs", site)).states,
					...(isReviewAddressMode(process.env) ? ends : []),
				].filter((row) => {
					const q = new URLSearchParams(row.state);
					return (
						row.page.endsWith("/index.html") &&
						q.get("game") === game.id &&
						!q.has("step") &&
						(q.has("state") || ["rules", "end"].includes(q.get("screen")))
					);
				});
				// an end the page's list names and the matrix names again is one position
				const keys = new Set(
					rows.map((row) => {
						const q = new URLSearchParams(row.state);
						q.sort();
						return q.toString();
					}),
				);
				assert.equal(keys.size, Object.keys(gallery.positions).length);
				for (const row of rows) {
					const q = new URLSearchParams(row.state);
					q.sort();
					const refs = gallery.positions[q.toString()];
					const t = Object.fromEntries(
						Object.entries(refs).map(([k, index]) => [
							k,
							gallery.fields[k][index],
						]),
					);
					if (q.get("screen") === "end") {
						assert.ok(t.report, row.state);
						continue;
					}
					assert.ok(engine.isCheckpointValid(t), row.state);
					const state = q.get("state"),
						view = draw(t, engine, deck, { state, drawing: gallery.drawing });
					if (["paused", "away", "back", "slept"].includes(state)) {
						assert.ok(
							t.covers.includes({ away: "away" }[state] ?? "pause"),
							row.state,
						);
						assert.ok(t.question, row.state);
					} else if (state) {
						const cycleStates = {
							// Ladder's seat draws one card a press, so its must-take is a legal draw; the other games owe one
							"must-take": () =>
								t.ladder
									? engine.listLegalActions(t).some((a) => a.type === "draw")
									: t.phase === "owing" && t.askedThisTurn,
							"no-deck": () =>
								t.phase === "choose" && t.zones.deck.length === 0,
							shuffle: () => t.rebuilds > 0 && t.zones.deck.length > 0,
							"last-deck": () =>
								t.rules.game.deckRebuildLimit - t.rebuilds === 1 &&
								t.zones.deck.length > 0,
							"round-finishing": () =>
								t.finishingRound?.toPlay[0] === t.turnSeat,
						};
						if (cycleStates[state]) assert.ok(cycleStates[state](), row.state);
						const equivalent = cycleStates[state]
							? t.phase
							: ({
									signal30: "question",
									deck: "question",
									"deck-right": "right",
									"board-two": "pick",
									exchanged: "ready",
								}[state] ?? state);
						assert.equal(view.state, equivalent, row.state);
					}
					for (const move of controls(viewMarkup(view)))
						assert.ok(
							engine
								.listLegalActions(t)
								.some((a) => JSON.stringify(a) === JSON.stringify(move)),
						);
				}
			},
		);
	}
});

it("AF.08 all four rules can offer a table without an offline measurement", () => {
	for (const game of [lastCardGame, ladder, collect, flash]) {
		const rule = ruleBook.games[game.id],
			seats = rule.seats[0];
		const offer = resolveSelectedOffer({
			rule,
			game,
			cards,
			areas,
			seats,
			answerSeconds: ruleBook.shared.timer.chosen,
		});
		assert.equal(isOfferReady(rule, offer), true, game.id);
	}
	assert.equal(Object.hasOwn(views, "offerModel"), false);
});
