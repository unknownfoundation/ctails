import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";

describe("The playing table at the page boundary", () => {
	it("an empty pile clears the last card and its spoken name", () => {
		const removed = [],
			pile = { removeAttribute: (key) => removed.push(key) },
			top = { replaceChildren: () => undefined, dataset: { card: "old" } };
		const paint = runForestModules({
			paths: [
				"features/table/managers/table-control-routing.mjs",
				"features/table/managers/question-window.mjs",
			],
			source: "\npaintPile",
			sandbox: {
				tableScene: { pile: [], controls: [] },
				table: {},
				pageDocument: new EventTarget(),
				TOP_CARD: ".top-card",
				PILE: ".pile",
				SUITS_BUTTON: ".suits button",
				selectElements: () => [],
				findElement: (selector) => (selector === ".pile" ? pile : top),
			},
		});
		paint({});
		assert.equal(top.dataset.card, undefined);
		assert.deepEqual(removed, ["role", "aria-label"]);
	});

	it("Play on returns focus to the choice that held it after the question controls remount", () => {
		const listeners = new Map(),
			focused = [];
		const SECOND_CHOICE = "Second choice";
		const heading = control("heading", "Heading");
		const otherBefore = control("other-choice", "Other choice");
		const choiceBefore = control("second-choice", SECOND_CHOICE);
		const choiceAfter = control("second-choice", SECOND_CHOICE);
		const otherAfter = control("other-choice", "Other choice");
		const view = { scrollTop: 0 };
		let mounted = [otherBefore, choiceBefore];
		function control(_name, label) {
			return {
				dataset: {},
				matches: () => false,
				closest: (selector) => (selector === ".question-panel" ? {} : null),
				getAttribute: (key) => (key === "aria-label" ? label : null),
			};
		}
		const state = {
			pageDocument: {
				addEventListener: (kind, listener) => listeners.set(kind, listener),
				getElementById: () => heading,
			},
			QUESTION_HEADING: "question-heading",
			QUESTION_PANEL: ".question-panel",
			QUESTION_CONTROLS: "button,a[href]",
			QUESTION_BODY: ".question-body",
			findElement: () => view,
			selectElements: () => mounted,
			focusQuiet: (element) => focused.push(element),
			focusPlay: (element) => focused.push(element),
		};
		const restore = runForestModules({
			paths: [
				"features/table/managers/table-control-routing.mjs",
				"features/table/managers/question-window.mjs",
			],
			source: "\nfocusStoredQuestionTarget",
			sandbox: state,
		});
		restore("card:question");
		listeners.get("focusin")({ target: choiceBefore });
		mounted = [otherAfter, choiceAfter];
		restore("card:question", JSON.stringify([null, SECOND_CHOICE]));
		assert.equal(focused.at(-1), choiceAfter);
		restore("card:shown");
		assert.equal(focused.at(-1), heading);
	});
});

startPageInputs();

describe("The slots on the playing table", () => {
	for (const [id, pile] of [
		["last-card", true],
		["collect", true],
		["ladder", true],
		["flash", false],
	]) {
		it(`${id} paints the deck and pile places from the scene`, () => {
			const table =
				id === "flash"
					? startBoardGame(flash, { seats: 1 }).table
					: game({ id, seats: 2, length: 5 }).table;
			const scene = tableSceneFor(table);
			const contents = runForestModules({
				paths: ["features/table/managers/seats.mjs"],
				source: "\nfindCentreContents",
				sandbox: { tableScene: scene },
			});
			assert.deepEqual(
				{ ...contents(table) },
				{ deck: id !== "flash", pile, timer: id !== "flash" },
			);
			if (id !== "flash") {
				table.zones.deck = [];
				assert.equal(tableSceneFor(table).deck.shown, false);
			}
		});
	}

	it("paints a question card with its area and drops an empty face", () => {
		const caption = { outerHTML: '<span class="caption">Area</span>' };
		const document = { addEventListener: () => undefined };
		const name = {
			setAttribute(key, value) {
				this[key] = value;
			},
		};
		const paint = runForestModules({
			paths: [
				"features/table/managers/table-control-routing.mjs",
				"features/table/managers/question-window.mjs",
			],
			source: "\npaintTableCard",
			sandbox: {
				pageDocument: document,
				showCardCaptions: true,
				findElement: (selector) =>
					selector === ".service-name" ? name : caption,
				CARD_CAPTION: ".caption",
				SERVICE_NAME: ".service-name",
				SERVICE_CAPTION: "service",
				gameData: {
					captionKinds: { "last-card": "area", collect: "service" },
				},
			},
		});
		const card = {
			face: '<span class="card"><span class="caption">Area</span></span>',
			serviceCaption: '<span class="caption">Service</span>',
			page: { service: "Amazon Service" },
		};
		const slot = {};
		paint(slot, card, "last-card");
		assert.equal(slot.innerHTML, card.face);
		assert.equal(caption.outerHTML, '<span class="caption">Area</span>');
		paint(slot, undefined, "collect");
		assert.equal(slot.innerHTML, "");
	});
});
