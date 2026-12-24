import { views } from "../../support/cloudforest/built-board.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildPlaces as places } from "../../../src/cloudforest/features/table/engine/table-rank.mjs";
import { buildPlaySession } from "../../../src/cloudforest/features/table/managers/play-session.mjs";
import { buildSeatsForTable } from "../../../src/cloudforest/engine/table-seats.mjs";
import { calculateLaidTiltShare } from "../../../src/cloudforest/features/table/engine/layout/laid-tilt.mjs";
import { config } from "../../../src/cloudforest/build/content/page-settings.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	resolveSelectedOffer,
	isOfferReady,
} from "../../../src/cloudforest/engine/offer.mjs";
import {
	forest,
	ruleBook,
} from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { resolveHandPress } from "../../../src/cloudforest/features/table/engine/hand-press.mjs";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { tableSceneFor } from "../../fixtures/cloudforest/scene-fixture.mjs";
import { buildCheckpointStore } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { resolveRulesFileName as rulesFile } from "../../../src/cloudforest/features/rules/rules.mjs";

const buildAddress = ({
	address,
	renderEnding,
	viewMarkup,
	game,
	currentOffer,
	rule,
	seatCount,
	caseDefaultDecks,
	selected,
	way,
	store,
	rulesLinks,
	noop,
	rows,
	fields,
	word,
	hasWord,
	caseScheduledEngineInputs,
	areas,
	cards,
	history,
	now,
}) => ({
	address,
	parameterNames: { seed: "seed" },
	tableSceneFor,
	isMotionBusy: false,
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
	readSetupDecks: () => caseDefaultDecks,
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
	checkpointStore: buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
	}),
	MILLISECONDS_PER_SECOND: 1000,
	findElement: (key, row) => {
		if (key === '[data-paused-tool="rules"]') {
			return rulesLinks.pause;
		}
		if (key === "input[name=captions][value=on]") {
			return { checked: true };
		}
		if (key === "img") {
			return { dataset: { animal: row.animal } };
		}
		if (key === ".seal") {
			return null;
		}
		if (key === ".caption") {
			return row.firstElementChild.caption;
		}
		if (key === ".service-name") {
			return { setAttribute: noop };
		}
		if (key === ".card") {
			return row.firstElementChild ?? row.children[0];
		}
		return row?.field;
	},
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
	findSeatInTurn: (position) => ({ dataset: { seat: position.turnSeat } }),
	savedGame: buildCheckpointStore,
	paintPhysicalCard: ({ container: row, place: physical }) => {
		row.innerHTML = physical.id;
	},
	formatHtmlText: views.escape,
	formatSuitWord: (suit) => `suit.${suit}`,
	formatCardName: () => "Physical card",
	spokenCardName: (rank, kind, service) =>
		[rank, kind, service].filter(Boolean).join(" "),
	flashAreas: forest.areaNames,
	...caseScheduledEngineInputs,
	stackedArrangement: { addEventListener: noop },
	isSetupReviewActive: false,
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
	tableSettingsStore: buildTableSettings({ store }),
	answerHistory: history,
	structuredClone,
	navigator: {},
	performance: { now },
	crypto: {
		getRandomValues: () => [
			(() => {
				if (game === collect) {
					return 11;
				}
				if (game === lastCardGame) {
					return 7;
				}
				return 12;
			})(),
		],
		randomUUID: () => "live",
	},
	hideSetup: noop,
	focusQuiet: noop,
	applySeatLights: noop,
	readMilliseconds: () => 1000,
});

const buildLoadTableNoop = ({
	noop,
	loadAnswerIndex,
	listeners,
	rulesLinks,
	createElement,
}) => ({
	loadTable: noop,
	loadBoardViews: noop,
	loadDecks: noop,
	applyPlayHistoryGuard: noop,
	startAfterRules: noop,
	loadAnswerIndex,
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
	CARD_SEAL: ".seal",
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
});

const prepareNoopFields = ({ seatCount, game, areas, cards, captionOf }) => {
	const noop = () => undefined,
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
	return {
		noop,
		fields,
		rows,
		rule,
		selected,
		currentOffer,
		listeners,
		createElement,
		rulesLinks,
	};
};

export const createBoardRuntime = ({
	seatCount,
	game,
	areas,
	cards,
	captionOf,
	address,
	renderEnding,
	viewMarkup,
	defaultDecks: caseDefaultDecks,
	way,
	store,
	word,
	hasWord,
	scheduledEngineInputs: caseScheduledEngineInputs,
	history,
	now,
	loadHistory,
}) => {
	const {
		noop,
		fields,
		rows,
		rule,
		selected,
		currentOffer,
		listeners,
		createElement,
		rulesLinks,
	} = prepareNoopFields({ seatCount, game, areas, cards, captionOf });
	const runtime = {
		...buildAddress({
			address,
			renderEnding,
			viewMarkup,
			game,
			currentOffer,
			rule,
			seatCount,
			caseDefaultDecks,
			selected,
			way,
			store,
			rulesLinks,
			noop,
			rows,
			fields,
			word,
			hasWord,
			caseScheduledEngineInputs,
			areas,
			cards,
			history,
			now,
		}),
		...buildLoadTableNoop({
			noop,
			loadAnswerIndex: async () => {
				runtime.answerHistory = await loadHistory();
			},
			listeners,
			rulesLinks,
			createElement,
		}),
	};
	runtime.click = (button) =>
		listeners.get("click")({
			target: button,
			detail: 0,
			stopImmediatePropagation: noop,
			preventDefault: noop,
		});
	return { runtime };
};
