// Exercise Forest’s pause, resume and visibility handlers for live and review tables.
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/about/about-sheet.mjs";
import "../../../../../../src/cloudforest/features/about/about-adapter.mjs";
import "../../../../../../src/cloudforest/features/table/managers/focus.mjs";
import "../../../../../../src/cloudforest/features/table/managers/pause.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { RULES_DEPARTURE } from "../../../../../../src/cloudforest/board-page.mjs";
import { focusAfterTableAction } from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import { EventEmitter } from "node:events";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";

function element(dataset = {}) {
	const events = new EventEmitter();
	return {
		dataset,
		addEventListener: events.on.bind(events),
		dispatch: events.emit.bind(events),
	};
}

function question(playing, { history, notices, warnings } = {}) {
	const pageDocument = element();
	const pageWindow = { ...element(), history };
	const table = element({ game: "ladder", gstate: "question" });
	const rules = element();
	const nodes = { dim: element(), rules, clear: element() };
	pageDocument.documentElement = { classList: { replace() {} } };
	pageDocument.getElementById = (id) => nodes[id];
	const noop = () => {};
	runForestModules(
		[
			"features/table/managers/pause.mjs",
			"features/about/about-sheet.mjs",
			"features/about/about-adapter.mjs",
			"features/table/managers/table-opening.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
		],
		"",
		{
			bindKeyAction: noop,
			bindKeyboardInput: noop,
			LEAVE_DIALOG: "#leave",
			PAUSE_ART: ".pause-art",
			playing,
			pageDocument,
			table,
			isMotionBusy: false,
			window: pageWindow,
			RULES_DEPARTURE,
			stackedArrangement: element(),
			main: { dataset: { screen: "play" } },
			GAME_LAST_CARD: "last-card",
			lastCardGame: {},
			collect: {},
			ladder: {},
			flash: {},
			findElement: () => null,
			selectElements: () => [],
			COVER_PAUSED: "paused",
			HAND_TOGGLE: ".hand-toggle",
			STATE_QUESTION: "question",
			PAUSE_CONTROLS: "#pause",
			RULES_OPEN: "rules-open",
			PAUSE_RULES: '[data-paused-tool="rules"]',
			RESUME_CONTROL: '[data-go="resume"]',
			CREATURE_SELECTOR: ".critter",
			DECK_STACK: ".deck",
			END_GAME: "over",
			PAUSE_END: "[data-paused-tool=end]",
			isSetupReviewActive: false,
			bindReadingSheet: noop,
			soundOn: false,
			paintLanternPressed: noop,
			release: noop,
			applyFocusReturn: noop,
			applyStoredTableFocus: noop,
			console: {
				warn(...warning) {
					warnings?.push(warning);
				},
			},
			showGameProblem(error) {
				if (!notices) throw error;
				notices.push(error);
			},
		},
	);
	return { pageDocument, pageWindow, table, rules };
}

function liveTable(covers = []) {
	const sent = [];
	const actions = ["pause", "resume", "hide", "visible"].map((type) => ({
		type,
	}));
	const playing = {
		table: { covers },
		actions: () => actions,
		async applyPlayAction(action) {
			sent.push(action.type);
		},
		async applyVisibility(hidden) {
			sent.push(hidden);
		},
	};
	return { ...question(playing), sent };
}

describe("Forest pause controls", () => {
	for (const firstReleased of ["away", "sleep"])
		it(
			"keeps End game disabled while Pause is interrupted, releasing " +
				firstReleased +
				" first",
			async () => {
				const covers = ["pause", "away", "sleep"];
				const position = { covers, seed: 1, completedTurns: 0 };
				const noop = () => {};
				const endingFocus = [];
				const endGame = { disabled: false };
				const leave = {
					addEventListener: noop,
					querySelector: () => ({}),
					showModal() {
						this.open = true;
					},
					open: false,
				};
				const nodes = { leave, "leave-owl": {} };
				const elements = {
					"#cover": { addEventListener: noop, removeAttribute: noop },
					'[data-paused-tool="end"]': endGame,
					".pause-reason": { dataset: {} },
					".pause-art": { dataset: {} },
					".pause-bubble": {},
				};
				const { paintPlayCover, showEndConfirmation } = runForestModules(
					["features/table/managers/pause.mjs"],
					"bindPauseCover(); ({ paintPlayCover, showEndConfirmation })",
					{
						playing: {
							table: position,
							actions: () => [{ type: "abandon" }],
						},
						ABANDON: "abandon",
						COVER_PAUSED: "paused",
						COVER_SLEPT: "slept",
						isPauseShown: true,
						pageDocument: { getElementById: (id) => nodes[id] },
						findElement: (selector) => elements[selector],
						table: { dataset: {}, removeAttribute: noop },
						window: { history: {}, clearTimeout: noop },
						gameData: {
							shared: { owlVariants: { "cover.leave": ["End game?"] } },
						},
						formatWord: String,
						paintLanternPressed: noop,
						applyTableHold: noop,
						applyStoredEndingFocus: (control) => endingFocus.push(control),
						applyFocusReturn: noop,
						applyPlayWake: noop,
					},
					{ skipInitializers: ["features/table/managers/pause.mjs"] },
				);
				for (const cover of ["away", "sleep"]) {
					position.covers = [cover];
					await paintPlayCover(position);
					assert.equal(endGame.disabled, false, cover);
				}
				for (const reasons of [
					covers,
					covers.filter((cover) => cover !== firstReleased),
				]) {
					position.covers = reasons;
					await paintPlayCover(position);
					assert.equal(endGame.disabled, true, reasons.join("+"));
					await showEndConfirmation();
					assert.equal(leave.open, false, reasons.join("+"));
					assert.equal(endingFocus.length, 0, reasons.join("+"));
				}
				position.covers = ["pause"];
				await paintPlayCover(position);
				assert.equal(endGame.disabled, false, "plain Pause");
				await showEndConfirmation();
				assert.equal(leave.open, true);
				assert.equal(endingFocus.length, 1);
			},
		);

	it("sends Pause and then Play on from the table button to the live game", () => {
		const covers = [];
		const { pageDocument, table, sent } = liveTable(covers);
		const button = {
			matches: (selector) => selector.split(",").includes("#pause"),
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

	for (const event of ["resume", "pageshow", "visibilitychange"]) {
		for (const refusesHistory of [false, true]) {
			it(
				"on " +
					event +
					(refusesHistory
						? ", warns once without showing a notice when return from Rules is refused"
						: ", resumes the table on return from Rules"),
				async () => {
					const tableId = "table";
					const refusal = new DOMException("History refused", "SecurityError");
					const history = {
						state: { [RULES_DEPARTURE]: tableId, preserved: true },
						replaceState(state) {
							if (refusesHistory) throw refusal;
							this.state = { ...state };
						},
					};
					const sent = [];
					const notices = [];
					const warnings = [];
					const playing = {
						table: { tableId, covers: ["pause"] },
						actions: () => [{ type: "wake" }, { type: "resume" }],
						async applyPlayAction(action) {
							sent.push(action.type);
						},
						async applyVisibility(hidden) {
							sent.push(hidden);
						},
					};
					const { pageDocument, pageWindow } = question(playing, {
						history,
						notices,
						warnings,
					});
					pageDocument.hidden = false;
					if (event === "pageshow")
						pageWindow.dispatch(event, { persisted: true });
					else pageDocument.dispatch(event);
					await setImmediate();
					assert.deepEqual(notices, []);
					assert.deepEqual(
						warnings,
						refusesHistory
							? [["Could not resume the table after Rules", refusal]]
							: [],
					);
					const beforeResume = event === "resume" ? "wake" : false;
					assert.deepEqual(
						sent,
						refusesHistory ? [beforeResume] : [beforeResume, "resume"],
					);
					assert.deepEqual(
						history.state,
						refusesHistory
							? { [RULES_DEPARTURE]: tableId, preserved: true }
							: { preserved: true },
					);
				},
			);
		}
	}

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
			["features/table/managers/focus.mjs"],
			"\n({applyPointerPause,applyStoredTableFocus,focusStoredTableTarget})",
			{
				pageDocument,
				questionWindow: null,
				table: { dataset: {} },
				HAND_CARD_ITEM: selector,
				END_GAME: "over",
				QUESTION_CONTROLS: "button,a[href]",
				selectElements: () => [second, replacement],
				stackedArrangement: { matches: false },
				tablePauseButton: pause,
			},
		);
		run.applyPointerPause({ target: pause });
		pageDocument.activeElement = pause;
		run.applyStoredTableFocus(pause, { detail: 1 });
		run.focusStoredTableTarget();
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
						"features/table/managers/focus.mjs",
						"features/table/managers/table-opening.mjs",
						"features/table/managers/table-session-actions.mjs",
						"features/table/managers/table-painting.mjs",
						"features/table/managers/table-leaving.mjs",
					],
					`
        readScene=()=>scene;
        ({applyStoredTableFocus,applyPlayingPosition})`,
					{
						pageDocument,
						table,
						scene,
						window: Object.assign(new EventTarget(), {
							CTales: { forestBoards: { focusAfterTableAction } },
						}),
						stackedArrangement: new EventTarget(),
						tablePauseButton: pause,
						HAND_CARD_ITEM: hand,
						QUESTION_CONTROLS: "button,a[href]",
						PICK: ".pick",
						DRAW_CARD: "draw-card",
						PAGE_HEADING: "h1",
						SUITS_BUTTON: ".suits button",
						coverActions: ["pause", "resume"],
						RESUMED: "resumed",
						isMotionBusy: true,
						soundOn: false,
						selectElements: () => mounted,
						readTableTurnSeat: () => table,
						questionWindow: { hidden: true },
						applyTableMotionFreeze() {},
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
				paint.applyStoredTableFocus(pause);
				await paint.applyPlayingPosition(
					{ ...position, covers: ["pause"] },
					[{ type: "covered" }],
					"pause",
				);
				assert.equal(pageDocument.activeElement, cover);
				old.visible = false;
				await paint.applyPlayingPosition(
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
