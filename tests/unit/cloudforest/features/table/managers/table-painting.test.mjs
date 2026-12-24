// A handover paints the new turn before giving focus to its playable control.

import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/focus.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { focusAfterTableAction } from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import { lastCardGame } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import "../../../../../../src/cloudforest/features/table/managers/acting-seat.mjs";
import "../../../../../../src/cloudforest/features/table/views/acting-seat.mjs";
import "../../../../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import { findSeatSignals as seatSignals } from "../../../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { tableSceneFor } from "../../../../../support/cloudforest/scene-fixture.mjs";
import { readSiteWord } from "../../../../../../src/cloudforest/build/content/locales.mjs";
import { formatSuitWord } from "../../../../../../src/cloudforest/shared/suit-words.mjs";
import { resolveQuestionCardEffect } from "../../../../../../src/cloudforest/features/table/engine/games/last-card-effect.mjs";
import { lastCardTable } from "../../../../../support/cloudforest/sheet-table.mjs";

describe("Focus when the table passes the turn", () => {
	async function turnFocus({
		canPlay = true,
		canDraw = false,
		hiddenFirst = false,
	} = {}) {
		const document = Object.assign(new EventTarget(), { body: {} });
		function control(thisCard) {
			const attributes = new Set();
			return Object.assign(new EventTarget(), {
				hasAttribute: (name) => attributes.has(name),
				setAttribute: (name) => attributes.add(name),
				removeAttribute: (name) => attributes.delete(name),
				matches: (selector) => selector.includes("button"),
				closest: (selector) =>
					selector === "[data-card]" ? { dataset: { card: thisCard } } : null,
				checkVisibility() {
					return !this.hidden;
				},
				scrollIntoView() {},
				focus() {
					document.activeElement = this;
				},
			});
		}
		const heading = control(),
			drawButton = control(),
			first = control("first"),
			second = control("second");
		first.hidden = hiddenFirst;
		const picks = canPlay ? [first, second] : [];
		drawButton.hidden = !canDraw;
		document.activeElement = canPlay ? heading : document.body;
		const noPaint = () => {};
		document.getElementById = (id) => (id === "h1" ? heading : drawButton);
		const table = {
			ownerDocument: document,
			dataset: {},
			toggleAttribute: noPaint,
			querySelector: () => null,
			querySelectorAll: () => picks,
		};
		const scope = {
			pageDocument: document,
			table,
			main: { dataset: {} },
			window: Object.assign(new EventTarget(), {
				CTales: { forestBoards: { focusAfterTableAction } },
			}),
			stackedArrangement: new EventTarget(),
			GAME_LAST_CARD: "last-card",
			lastCardGame,
			collect: {},
			GAME: { flash: "flash", collect: "collect" },
			PICK: ".pick",
			SUITS_BUTTON: ".suits button",
			PAGE_HEADING: "h1",
			DRAW_CARD: "draw-card",
			CARD_FIGURE: ".card-figure",
			ANSWERS_ALOUD: "aloud",
			RESUMED: "resumed",
			isSetupReviewActive: false,
			questionFocus: null,
			questionPhase: null,
			questionWindow: { hidden: true },
			playing: {
				actions: () => (canDraw ? [{ type: "draw" }] : [{ type: "play" }]),
			},
			findElement: () => ({ dataset: {} }),
			readTableTurnSeat: () => ({ dataset: { seat: "two" } }),
			formatGameName: (id) => id,
			noPaint,
			playDealReceipts: noPaint,
			hideQuestionWindow: noPaint,
			applyTableMotionFreeze: noPaint,
			isMotionBusy: false,
			soundOn: false,
			gameData: { shared: {} },
			buildSceneOf: (_, _events, { actions }) => ({
				focus: canDraw ? "deck" : "first",
				moves: [],
				plates: { two: { gold: true } },
				signals: { actor: null },
				controls: actions.map((action) => ({ action })),
				pileShown: true,
			}),
			paintDeckArrow: noPaint,
			showTableCentre: noPaint,
			paintPile: noPaint,
			paintBoardPanel: noPaint,
			paintPlayCover: noPaint,
			paintTableOwl: noPaint,
			paintActingSeat: noPaint,
			findActor: noPaint,
			applyTableLayout: noPaint,
			paintTableClock: noPaint,
			paintDecks: noPaint,
			paintQuestionClock: noPaint,
		};
		const paint = runForestModules(
			[
				"features/table/managers/focus.mjs",
				"features/table/managers/table-opening.mjs",
				"features/table/managers/table-session-actions.mjs",
				"features/table/managers/table-painting.mjs",
				"features/table/managers/table-leaving.mjs",
			],
			"\npaintPlaySeats=noPaint; onTableEvent=noPaint; applyPlayingPosition",
			scope,
		);
		await paint(
			{
				game: "last-card",
				phase: "choose",
				seats: ["one", "two"],
				covers: [],
				rules: { game: { handSize: 6 } },
			},
			[{ type: "turnOpened", seat: "two" }],
			"next",
		);
		return { document, first, second, drawButton };
	}

	for (const input of ["keydown", "pointermove", "pointerdown"]) {
		it("focuses the first playable card quietly until " + input, async () => {
			const { document, first } = await turnFocus();
			assert.equal(document.activeElement, first);
			assert.equal(first.hasAttribute("data-quiet-focus"), true);
			document.dispatchEvent(new Event(input));
			assert.equal(first.hasAttribute("data-quiet-focus"), false);
		});
	}

	it("a hidden first card passes focus to the next visible play", async () => {
		const { document, second } = await turnFocus({ hiddenFirst: true });
		assert.equal(document.activeElement, second);
		assert.ok(second.hasAttribute("data-quiet-focus"));
	});
	it("keeps the draw action reachable when the new hand has no play", async () => {
		const { document, drawButton } = await turnFocus({
			canPlay: false,
			canDraw: true,
		});
		assert.equal(document.activeElement, drawButton);
	});
});

startPageInputs();

describe("The playing table at the page boundary", () => {
	it("names the one draw that found a fitting Last card play", () => {
		const table = lastCardTable();
		const cone = ["number", "cone"],
			leaf = ["number", "leaf"];
		table.arrange({
			hands: [[cone, leaf], [leaf]],
			stock: [cone],
			reserve: [leaf],
		});
		table.press("play");
		table.judge("right");
		table.press("next");
		// One press draws one card; this one fits, so the turn stays with the seat that drew it.
		table.press("draw");
		const prompt = { textContent: "" };
		const questionPrompt = { textContent: "" };
		const paint = runForestModules(
			["features/table/managers/owl-prompt.mjs"],
			"\npaintTableOwl",
			{
				gameData: {
					shared: {
						owlVariants: {
							"choose.last-card": ["{name}, choose a card. {detail}"],
						},
					},
				},
				buildBoardNames: () => ({ "seat-0": "Hazel", "seat-1": "Alder" }),
				findActor: () => ({ dataset: { seat: "seat-1" } }),
				playingCards: new Map(),
				tableScene: {
					...tableSceneFor(table.table),
					owl: {
						key: "choose.last-card",
						index: 0,
						fields: { seat: "seat-1" },
					},
				},
				JOKER_KIND_ID: "joker",
				resolveQuestionCardEffect,
				formatSuitWord,
				GAME: { flash: "flash", ladder: "ladder", collect: "collect" },
				formatWord: (key, values, count) =>
					readSiteWord(key, count).replace(
						/\{(\w+)\}/g,
						(_, name) => values[name],
					),
				table: {},
				questionWindow: {},
				findElement: (selector) =>
					selector === ".owl-prompt" ? prompt : questionPrompt,
			},
		);
		const position = table.table;
		const owl = {
			state: {
				key: "choose.last-card",
				index: 0,
				fields: { seat: "seat-1" },
			},
		};
		paint({ ...position, owl }, table.actions("play"), "focus");
		assert.match(prompt.textContent, /You drew 1 card to find a play\./);
		assert.equal(questionPrompt.textContent, "");
	});

	it("only the acting seat has aria-current and a cover clears it", () => {
		const heard = [];
		const seats = ["1", "3"].map((id) => ({
			id,
			dataset: { seat: id },
			attributes: new Map(),
			setAttribute(key, value) {
				this.attributes.set(key, value);
			},
			removeAttribute(key) {
				this.attributes.delete(key);
			},
		}));
		const table = {
			dataset: {},
			toggleAttribute(key, value) {
				this[key] = value;
			},
		};
		const acts = runForestModules(
			[
				"features/table/managers/acting-seat.mjs",
				"features/table/views/acting-seat.mjs",
			],
			"\n(t,actions)=>paintActingSeat(t,findPlaySeat(seatSignals(t,actions).inTurn),seatSignals(t,actions).gold)",
			{
				table,
				tableSeats: seats,
				seatSignals,
				GAME: { all: "all", flash: "flash" },
				findPlaySeat: (id) => seats.find((seat) => seat.id === id),
				previousView: { turnSeat: "1" },
				writeSpokenWord: (line) => heard.push(line),
				readNameOf: (seat) => "Fox " + seat.id,
				formatWord: (_, slots) => slots.name + "'s turn.",
			},
		);
		acts({ game: "last-card", turnSeat: "3", covers: [] }, [
			{ type: "play", seat: "3" },
		]);
		assert.deepEqual(
			seats.map((seat) => seat.attributes.get("aria-current")),
			[undefined, "true"],
		);
		assert.deepEqual(heard, ["Fox 3's turn."]);
		acts(
			{
				game: "last-card",
				turnSeat: "3",
				covers: [],
				question: { seats: ["1"] },
			},
			[{ type: "pick", seat: "1" }],
		);
		assert.deepEqual(
			seats.map((seat) => seat.attributes.get("aria-current")),
			["true", undefined],
		);
		acts({ game: "last-card", turnSeat: "3", covers: ["pause"] }, []);
		assert.ok(seats.every((seat) => !seat.attributes.has("aria-current")));
		assert.equal(table["data-current-seat"], false);
	});

	it("Last card keeps its signals on the seat whose answer's window is open, announces the owner of Next and keeps the answering portrait", () => {
		const seats = ["1", "3"].map((id) => ({
			dataset: { seat: id },
			attributes: new Map(),
			setAttribute(key, value) {
				this.attributes.set(key, value);
			},
			removeAttribute(key) {
				this.attributes.delete(key);
			},
		}));
		const portrait = {
			cloneNode: () => '<img src="fox.svg" alt="">',
			classList: { contains: () => false },
		};
		const portraits = {
			replaceChildren(...children) {
				this.children = children;
			},
			classList: { toggle() {} },
		};
		const turn = { textContent: "" };
		const paint = runForestModules(
			[
				"features/table/managers/acting-seat.mjs",
				"features/table/views/acting-seat.mjs",
				"features/table/managers/table-control-routing.mjs",
				"features/table/managers/question-window.mjs",
			],
			`
      (position,actions)=>{
        const {actor,inTurn,gold}=seatSignals(position,actions);
        paintActingSeat(position,findPlaySeat(inTurn),gold);
        paintQuestionAttribution(position,findPlaySeat(actor));
      }
    `,
			{
				table: { toggleAttribute() {} },
				tableSeats: seats,
				seatSignals,
				GAME: { all: "all" },
				findPlaySeat: (id) => seats.find((seat) => seat.dataset.seat === id),
				questionWindow: {},
				findElement: (selector) =>
					selector === ".question-portraits" ? portraits : turn,
				selectElements: (selector, seat) =>
					selector === ".portrait" && seat === seats[0] ? [portrait] : [],
				formatWord: (_, slots) => slots.name + "'s turn.",
				readNameOf: (seat) => (seat === seats[0] ? "Fox" : "Hare"),
			},
			{ skipInitializers: ["features/table/managers/question-window.mjs"] },
		);
		paint(
			{
				game: "last-card",
				covers: [],
				turnSeat: "1",
				question: { seats: ["1"], judged: true },
			},
			[{ type: "next", seat: "3" }],
		);
		// the signals stay on the seat whose question's window is open; the announcement still names the owner of Next
		assert.deepEqual(
			seats.map((seat) => seat.attributes.get("aria-current")),
			["true", undefined],
		);
		assert.equal(turn.textContent, "Hare's turn.");
		assert.deepEqual(portraits.children, ['<img src="fox.svg" alt="">']);
	});
});
