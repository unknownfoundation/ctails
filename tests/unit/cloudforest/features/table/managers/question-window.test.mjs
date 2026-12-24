import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { flashGame as flash } from "../../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import {
	applyPile,
	applyStoredQuestionFocus,
	applyTableCard,
	bindQuestionWindow,
	bindQuestionWindowElements,
	clearQuestionPhase,
	startQuestionWindow,
} from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import {
	bindSeats,
	showTableCentre,
} from "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import { startBoardGame } from "../../../../../fixtures/cloudforest/board-game-position.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

describe("The playing table at the page boundary", () => {
	it("an empty pile clears the last card and its spoken name", (test) => {
		const page = builtDocument(
			'<html><body><main id="main"><div id="table"><div class="pile" role="img" aria-label="Old card"><div class="top-card" data-card="old">old</div></div></div></main></body></html>',
		);
		const pile = page.querySelector(".pile"),
			top = page.querySelector(".top-card");
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = page;
		startBoardPage({ params: {} });
		bindQuestionWindow({ readTableScene: () => ({ pile: [], controls: [] }) });
		assert.equal(top.dataset.card, "old");
		assert.equal(pile.getAttribute("aria-label"), "Old card");
		applyPile({});
		assert.equal(top.dataset.card, undefined);
		assert.equal(top.textContent, "");
		assert.equal(pile.hasAttribute("role"), false);
		assert.equal(pile.hasAttribute("aria-label"), false);
	});

	it("Play on returns focus to the choice that held it after the question controls remount", async (test) => {
		const page = builtDocument(
			'<html><body><main id="main"><div id="table"></div><dialog id="question-window"><div class="question-panel"><h2 id="question-heading">Heading</h2><div class="question-body"><button aria-label="Other choice">Other</button><button aria-label="Second choice">Second</button></div></div></dialog></main></body></html>',
		);
		const question = page.getElementById("question-window");
		const heading = page.getElementById("question-heading");
		const body = question.querySelector(".question-body");
		const focused = [];
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = page;
		startBoardPage({ params: {} });
		bindQuestionWindow({
			applyQuietFocus: (element) => focused.push(element),
			applyPlayFocus: (element) => focused.push(element),
			onTablePress: () => undefined,
			applyPointerPause: () => undefined,
		});
		bindQuestionWindowElements(question, {});
		clearQuestionPhase();
		startQuestionWindow();
		applyStoredQuestionFocus("card:question");
		const choiceBefore = body
			.querySelectorAll("button")
			.find((button) => button.getAttribute("aria-label") === "Second choice");
		await choiceBefore.fire("focusin");
		body.innerHTML =
			'<button aria-label="Other choice">Other again</button><button aria-label="Second choice">Second again</button>';
		const choiceAfter = body
			.querySelectorAll("button")
			.find((button) => button.getAttribute("aria-label") === "Second choice");
		assert.notEqual(choiceBefore, choiceAfter);
		applyStoredQuestionFocus(
			"card:question",
			JSON.stringify([null, "Second choice"]),
		);
		assert.equal(focused.at(-1), choiceAfter);
		applyStoredQuestionFocus("card:shown");
		assert.equal(focused.at(-1), heading);
	});
});

readPageInputs();

describe("The slots on the playing table", () => {
	for (const [id, pile] of [
		["last-card", true],
		["collect", true],
		["ladder", true],
		["flash", false],
	]) {
		it(`${id} paints the deck and pile places from the scene`, (test) => {
			const table =
				id === "flash"
					? startBoardGame(flash, { seats: 1 }).table
					: game({ id, seats: 2, length: 5 }).table;
			const page = builtDocument(
				'<html><body><main id="main"><div id="table"><div class="heap"><div class="deck"></div><div class="pile"></div><div class="timer"></div></div></div></main></body></html>',
			);
			test.after(() => Reflect.deleteProperty(globalThis, "document"));
			globalThis.document = page;
			startBoardPage({ params: {} });
			bindSeats({ readTableScene: () => tableSceneFor(table) });
			showTableCentre(table);
			assert.deepEqual(
				{
					deck: !page.querySelector(".deck").hidden,
					pile: !page.querySelector(".pile").hidden,
					timer: !page.querySelector(".timer").hidden,
				},
				{ deck: id !== "flash", pile, timer: id !== "flash" },
			);
			if (id !== "flash") {
				table.zones.deck = [];
				assert.equal(tableSceneFor(table).deck.shown, false);
				showTableCentre(table);
				assert.equal(page.querySelector(".deck").hidden, true);
			}
		});
	}

	it("paints a question card with its area", (test) => {
		const page = builtDocument(
			'<html><body><main id="main"><div id="table"><div id="slot"></div></div></main></body></html>',
		);
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		globalThis.document = page;
		startBoardPage({ params: {} });
		const card = {
			face: '<span class="card"><span class="caption">Area</span></span>',
			serviceCaption: '<span class="caption">Service</span>',
			page: { service: "Amazon Service" },
		};
		const slot = page.getElementById("slot");
		applyTableCard(slot, card, true);
		assert.equal(slot.innerHTML, card.face);
		assert.equal(
			slot.querySelector(".caption").outerHTML,
			'<span class="caption">Area</span>',
		);
	});
});
