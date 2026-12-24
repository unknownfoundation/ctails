import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import "../../../../../../src/cloudforest/features/table/managers/focus.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";
import { focusAfterTableAction } from "../../../../../../src/cloudforest/features/table/managers/table-focus.mjs";
import { it } from "node:test";

it("Escape pause and resume return focus to the same card after the hand repaints", () => {
	const secondId = "second-card";
	const restored = [];
	const card = (id) => ({
		closest: (selector) =>
			selector === "[inert]" ? null : { dataset: { card: id } },
		matches: () => false,
		checkVisibility: () => true,
		hasAttribute: () => true,
		focus() {
			restored.push(this);
			document.activeElement = this;
		},
		scrollIntoView: () => undefined,
	});
	const active = card(secondId),
		remounted = card(secondId);
	const document = { activeElement: active };
	const position = { covers: [], endReason: null };
	const sandbox = {
		pageDocument: document,
		playing: { table: position },
		table: { hidden: false },
		tablePauseButton: {},
		questionWindow: { hidden: true },
		stackedArrangement: { matches: false },
		selectElements: () => [card("first-card"), remounted],
		applyPlayIntent: () => {
			position.covers = ["pause"];
			document.activeElement = {};
		},
		startPlayingAgain: () => {
			position.covers = [];
		},
	};
	const pressEscape = runForestModules({
		paths: [
			"features/table/managers/focus.mjs",
			"features/table/managers/card-presses.mjs",
		],
		source: `
    () => {
      applyTablePause();
      applyTablePause();
      if (tablePauseFocus) focusStoredTableTarget();
    }
  `,
		sandbox,
		options: { skipInitializers: ["features/table/managers/card-presses.mjs"] },
	});
	pressEscape();
	assert.equal(restored[0], remounted);
	assert.deepEqual(position.covers, []);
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
		scrollIntoView: () => undefined,
	});
	const first = card("first"),
		replacement = card("first"),
		second = card("second");
	const pause = { closest: () => pause };
	const pageDocument = { activeElement: first };
	const run = runForestModules({
		paths: ["features/table/managers/focus.mjs"],
		source:
			"\n({applyPointerPause,applyStoredTableFocus,focusStoredTableTarget})",
		sandbox: {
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
	});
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
					closest: (selector) => {
						if (selector === "#table") {
							return table;
						}
						if ([hand, "[data-card]"].includes(selector)) {
							return row;
						}
						return null;
					},
					checkVisibility() {
						return this.visible;
					},
					matches: (selector) => selector.includes("button"),
					hasAttribute: () => true,
					focus() {
						pageDocument.activeElement = this;
					},
					scrollIntoView: () => undefined,
				};
			}
			const pause = button(),
				first = button("first"),
				old = button("second"),
				second = button("second");
			const mounted = remembered === "missing card" ? [first] : [first, second];
			table.querySelectorAll = () => mounted;
			pageDocument.getElementById = (id) => (id === "draw-card" ? null : pause);
			const scene = { moves: [], cues: [], focus: "first" };
			const paint = runForestModules({
				paths: [
					"features/table/managers/focus.mjs",
					"features/table/managers/table-opening.mjs",
					"features/table/managers/table-session-actions.mjs",
					"features/table/managers/table-painting.mjs",
					"features/table/managers/table-leaving.mjs",
				],
				source: `
        readScene=()=>scene;
        ({applyStoredTableFocus,applyPlayingPosition})`,
				sandbox: {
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
					applyTableMotionFreeze: () => undefined,
					paintPlayCover(t) {
						table.dataset.cover = t.covers[0] ?? "";
						pageDocument.activeElement = t.covers.length
							? cover
							: pageDocument.body;
					},
				},
			});
			const cover = button(),
				position = {
					game: "last-card",
					phase: "choose",
					rules: { game: { handSize: 6 } },
				};
			pageDocument.activeElement = remembered === "pause button" ? pause : old;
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
				(() => {
					if (remembered === "pause button") {
						return pause;
					}
					if (remembered === "missing card") {
						return first;
					}
					return second;
				})(),
			);
			assert.ok(pageDocument.activeElement.checkVisibility());
		},
	);
}
