// Exercise Forest’s pause, resume and visibility handlers for live and review tables.
import { runForestModules } from "./module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/managers/table/about-sheet.mjs";
import "../../../src/cloudforest/managers/table/focus.mjs";
import "../../../src/cloudforest/managers/table/pause.mjs";
import "../../../src/cloudforest/managers/table/question-window.mjs";
import "../../../src/cloudforest/managers/table/table-control-routing.mjs";
import "../../../src/cloudforest/managers/table/table-leaving.mjs";
import "../../../src/cloudforest/managers/table/table-opening.mjs";
import "../../../src/cloudforest/managers/table/table-painting.mjs";
import "../../../src/cloudforest/managers/table/table-session-actions.mjs";
import assert from "node:assert/strict";
import { focusAfterTableAction } from "../../../src/cloudforest/managers/table/table-focus.mjs";
import { EventEmitter } from "node:events";
import { describe, it } from "node:test";

function element(dataset = {}) {
	const events = new EventEmitter();
	return {
		dataset,
		addEventListener: events.on.bind(events),
		dispatch: events.emit.bind(events),
	};
}

function question(playing) {
	const pageDocument = element();
	const table = element({ game: "ladder", gstate: "question" });
	const rules = element();
	const nodes = { dim: element(), rules, clear: element() };
	pageDocument.documentElement = { classList: { replace() {} } };
	pageDocument.getElementById = (id) => nodes[id];
	const noop = () => {};
	runForestModules(
		[
			"managers/table/pause.mjs",
			"managers/table/about-sheet.mjs",
			"managers/table/table-opening.mjs",
			"managers/table/table-session-actions.mjs",
			"managers/table/table-painting.mjs",
			"managers/table/table-leaving.mjs",
			"managers/table/table-control-routing.mjs",
			"managers/table/question-window.mjs",
		],
		"",
		{
			onKey: noop,
			observeKeyboardInput: noop,
			LEAVE_DIALOG: "#leave",
			PAUSE_ART: ".pause-art",
			playing,
			pageDocument,
			table,
			motionBusy: false,
			window: element(),
			narrow: element(),
			main: { dataset: { screen: "play" } },
			GAME_LAST_CARD: "last-card",
			lastCardGame: {},
			collect: {},
			ladder: {},
			flash: {},
			$: () => null,
			$$: () => [],
			COVER_PAUSED: "paused",
			HAND_TOGGLE: ".hand-toggle",
			STATE_QUESTION: "question",
			PAUSE_CONTROLS: "#pause",
			RULES_OPEN: "rules-open",
			PAUSE_RULES: '[data-paused-tool="rules"]',
			RESUME_CONTROL: '[data-go="resume"]',
			CRITTER: ".critter",
			DECK_STACK: ".deck",
			END_GAME: "over",
			PAUSE_END: "[data-paused-tool=end]",
			reviewSetup: false,
			bindReadingSheet: noop,
			soundOn: false,
			pausedIs: noop,
			release: noop,
			giveBack: noop,
			rememberTableFocus: noop,
			showGameProblem(error) {
				throw error;
			},
		},
	);
	return { pageDocument, table, rules };
}

function liveTable(covers = []) {
	const sent = [];
	const actions = ["pause", "resume", "hide", "visible"].map((type) => ({
		type,
	}));
	const playing = {
		table: { covers },
		actions: () => actions,
		async send(action) {
			sent.push(action.type);
		},
		async visibility(hidden) {
			sent.push(hidden);
		},
	};
	return { ...question(playing), sent };
}

describe("Forest pause controls", () => {
	it("sends Pause and then Play on from the table button to the live game", () => {
		const covers = [];
		const { pageDocument, table, sent } = liveTable(covers);
		const button = {
			matches: (selector) => selector === "#pause",
			closest: () => null,
		};
		const click = {
			target: {
				closest: (selector) =>
					selector.startsWith(".c-dialog") || selector === "#page-notices"
						? null
						: button,
			},
			stopImmediatePropagation() {},
			preventDefault() {},
		};
		pageDocument.dispatch("click", click);
		assert.deepEqual(sent, ["pause"]);
		covers.push("pause");
		table.dataset.cover = "paused";
		pageDocument.dispatch("click", click);
		assert.deepEqual(sent, ["pause", "resume"]);
	});

	it("AF.04 hands hiding and returning to the tab to the live game", () => {
		const { pageDocument, table, sent } = liveTable();
		pageDocument.hidden = true;
		pageDocument.dispatch("visibilitychange");
		assert.deepEqual(sent, [true]);
		assert.equal(table.dataset.cover, undefined);
		pageDocument.hidden = false;
		pageDocument.dispatch("visibilitychange");
		assert.deepEqual(sent, [true, false]);
	});

	it("hands focus back to the same card when the pause button takes focus and the card remounts", () => {
		const selector = ".hand > li";
		const card = (id) => ({
			dataset: {},
			checkVisibility: () => true,
			matches: () => false,
			hasAttribute: () => true,
			closest: (key) => (key === selector ? { dataset: { card: id } } : null),
			focus() {
				pageDocument.activeElement = this;
			},
			scrollIntoView() {},
		});
		const first = card("first"),
			replacement = card("first"),
			second = card("second");
		const pause = { closest: () => pause };
		const pageDocument = { activeElement: first };
		const run = runForestModules(
			["managers/table/focus.mjs"],
			"\n({recordPointerPause,rememberTableFocus,restoreTableFocus})",
			{
				pageDocument,
				questionWindow: null,
				table: { dataset: {} },
				HAND_CARD_ITEM: selector,
				END_GAME: "over",
				QUESTION_CONTROLS: "button,a[href]",
				$$: () => [second, replacement],
				narrow: { matches: false },
				tablePauseButton: pause,
			},
		);
		run.recordPointerPause({ target: pause });
		pageDocument.activeElement = pause;
		run.rememberTableFocus(pause, { detail: 1 });
		run.restoreTableFocus();
		assert.equal(pageDocument.activeElement, replacement);
	});

	for (const remembered of ["pause button", "remounted card", "missing card"]) {
		it(
			"Play on during a deal restores visible focus after a pause on the " +
				remembered,
			async () => {
				const pageDocument = new EventTarget();
				pageDocument.body = {};
				const table = {
					ownerDocument: pageDocument,
					dataset: {},
					querySelector: () => null,
				};
				const hand = ".hand > li";
				function button(id) {
					const row = id && { dataset: { card: id } };
					return {
						dataset: {},
						visible: true,
						closest: (selector) =>
							selector === "#table"
								? table
								: [hand, "[data-card]"].includes(selector)
									? row
									: null,
						checkVisibility() {
							return this.visible;
						},
						matches: (selector) => selector.includes("button"),
						hasAttribute: () => true,
						focus() {
							pageDocument.activeElement = this;
						},
						scrollIntoView() {},
					};
				}
				const pause = button(),
					first = button("first"),
					old = button("second"),
					second = button("second");
				const mounted =
					remembered === "missing card" ? [first] : [first, second];
				table.querySelectorAll = () => mounted;
				pageDocument.getElementById = (id) =>
					id === "draw-card" ? null : pause;
				const scene = { moves: [], cues: [], focus: "first" };
				const paint = runForestModules(
					[
						"managers/table/focus.mjs",
						"managers/table/table-opening.mjs",
						"managers/table/table-session-actions.mjs",
						"managers/table/table-painting.mjs",
						"managers/table/table-leaving.mjs",
					],
					`
        readScene=()=>scene;
        ({rememberTableFocus,paintPlaying})`,
					{
						pageDocument,
						table,
						scene,
						window: Object.assign(new EventTarget(), {
							CTales: { forestBoards: { focusAfterTableAction } },
						}),
						narrow: new EventTarget(),
						tablePauseButton: pause,
						HAND_CARD_ITEM: hand,
						QUESTION_CONTROLS: "button,a[href]",
						PICK: ".pick",
						DRAW_CARD: "draw-card",
						PAGE_HEADING: "h1",
						SUITS_BUTTON: ".suits button",
						COVER_ACTIONS: ["pause", "resume"],
						RESUMED: "resumed",
						motionBusy: true,
						soundOn: false,
						$$: () => mounted,
						mover: () => table,
						questionWindow: { hidden: true },
						freezeTableMotion() {},
						paintPlayCover(t) {
							table.dataset.cover = t.covers[0] ?? "";
							pageDocument.activeElement = t.covers.length
								? cover
								: pageDocument.body;
						},
					},
				);
				const cover = button(),
					position = {
						game: "last-card",
						phase: "choose",
						rules: { game: { handSize: 6 } },
					};
				pageDocument.activeElement =
					remembered === "pause button" ? pause : old;
				paint.rememberTableFocus(pause);
				await paint.paintPlaying(
					{ ...position, covers: ["pause"] },
					[{ type: "covered" }],
					"pause",
				);
				assert.equal(pageDocument.activeElement, cover);
				old.visible = false;
				await paint.paintPlaying(
					{ ...position, covers: [] },
					[{ type: "resumed" }],
					"resume",
				);
				assert.equal(
					pageDocument.activeElement,
					remembered === "pause button"
						? pause
						: remembered === "missing card"
							? first
							: second,
				);
				assert.ok(pageDocument.activeElement.checkVisibility());
			},
		);
	}

	it("leaves the table unchanged when a tab has no game to pause", () => {
		const { pageDocument, table } = question(null);
		pageDocument.hidden = true;
		pageDocument.dispatch("visibilitychange");
		assert.equal(table.dataset.cover, undefined);
	});
});
