// The card controls distinguish card presses from other table actions.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
	bindOutsideCardPressListener,
} from "../../../../../../src/cloudforest/features/table/adapters/card-controls.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const visible = (control) => !control.hidden;

const selectAll = (selector, scope) => scope.querySelectorAll(selector);

it("ignores a click inside a pick and dispatches a click outside it", async () => {
	const page = builtDocument(`
		<html><body><section id="table">
			<ul class="hand"><li><button class="pick"><span id="card">Card</span></button></li></ul>
			<button id="outside">Draw</button>
		</section></body></html>
	`);
	const outsidePresses = [];

	bindOutsideCardPressListener(page, () => outsidePresses.push("outside"));
	await page.getElementById("outside").click();
	assert.deepEqual(outsidePresses, ["outside"]);

	await page.getElementById("card").click();
	assert.deepEqual(outsidePresses, ["outside"]);
});

it("reads a picked hand or Flash card and the table's hidden state", () => {
	const page = builtDocument(`
		<li class="picked">Outside the table</li>
		<section id="table" hidden>
			<ul class="hand"><li>Hand card</li></ul>
			<ul class="flash-board"><li>Flash card</li></ul>
		</section>
	`);
	const table = page.getElementById("table");
	const select = (selector, scope) => scope.querySelector(selector);
	const hand = table.querySelector(".hand li");
	const flash = table.querySelector(".flash-board li");

	assert.equal(hasLiftedCard(table, select), false);
	hand.classList.add("picked");
	assert.equal(hasLiftedCard(table, select), true);
	hand.classList.remove("picked");
	flash.classList.add("picked");
	assert.equal(hasLiftedCard(table, select), true);
	assert.equal(isTableHidden(table), true);
	table.hidden = false;
	assert.equal(isTableHidden(table), false);
});

it("selects the first visible matching action inside each action's own scope", () => {
	const page = builtDocument(`
		<button class="show-ans">Outside the question</button>
		<dialog id="question">
			<button>Unrelated</button>
			<button class="show-ans" hidden>Reveal</button>
			<button class="confirm">Confirm</button>
			<button data-game-go="next">Next</button>
		</dialog>
		<section id="table">
			<button data-move="draw">Outside the Collect board</button>
			<div class="game-panel-collect">
				<button data-move="ask" hidden>Ask</button>
				<button data-move="pick">Pick</button>
				<button data-move="pass">Pass</button>
			</div>
		</section>
	`);
	const question = page.getElementById("question");
	const table = page.getElementById("table");

	assert.equal(
		readQuestionMainAction(question, selectAll, visible).textContent,
		"Confirm",
	);
	question.querySelector(".confirm").hidden = true;
	assert.equal(
		readQuestionMainAction(question, selectAll, visible).textContent,
		"Next",
	);
	assert.equal(
		readCollectMainAction(table, selectAll, visible).textContent,
		"Pick",
	);
	table.querySelector('[data-move="pick"]').hidden = true;
	table.querySelector('[data-move="pass"]').hidden = true;
	assert.equal(readCollectMainAction(table, selectAll, visible), undefined);
});
