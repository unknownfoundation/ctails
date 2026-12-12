// node --test tests/table/two-answers.test.mjs
// A question of two answers, rendered in the table's question window: the marks are check boxes, "Pick 2" stands before them in the
// window's own ink, and the action is unavailable until exactly two are picked. No card of the deck asks for two answers today, so no
// registered address shows one; the window is filled with the table's own view of such a question.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { boardView } from "../../src/cloudforest/features/table/views/board-view.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const OPEN_QUESTION = "?state=played";
const CHOICES = ["a", "b", "c"];
const RIGHT_ANSWERS = 2;
const CONTRAST_AT_LEAST = 4.5;
const TARGET_AT_LEAST = 24;
const FILL_THE_WINDOW = (view) => `(() => {
  document.querySelector('.question-content').innerHTML = ${JSON.stringify(view.body)};
  document.querySelector('.question-actions').innerHTML = ${JSON.stringify(view.actions)};
})()`;

const card = {
	id: "card",
	suit: "what",
	kind: "which",
	rank: "5",
	print: "low",
	family: "pick-type",
	stripHidden: false,
	page: { service: "Service", prompt: { ask: "Which two?", clue: "" } },
	choiceLabels: { a: "A", b: "B", c: "C" },
};
const word = (key, slots) =>
	key === "question.pickCount" ? "Pick " + slots.n : key;
function questionOfTwoAnswers(picks) {
	const question = {
		id: card.id,
		mode: "pick",
		choices: CHOICES,
		required: RIGHT_ANSWERS,
		picks,
		revealed: false,
		judged: false,
	};
	const confirmable = picks.length === RIGHT_ANSWERS;
	const actions = [
		...CHOICES.map((choice) => ({ type: "pick", choice })),
		...(confirmable ? [{ type: "confirm" }] : []),
	];
	return boardView({
		table: { game: "collect", question, results: [] },
		actions,
		cards: new Map([[card.id, card]]),
		names: {},
		word,
		escape: String,
		render: (parts) => parts,
	}).question();
}

// run in the page: the count's contrast against the first opaque ground behind it, and the marks and the action as drawn
function readWindow() {
	const toChannels = (text) => text.match(/[\d.]+/g).map(Number);
	const luminance = ([r, g, b]) => {
		const [lr, lg, lb] = [r, g, b].map((channel) => {
			const value = channel / 255;
			return value <= 0.03928
				? value / 12.92
				: ((value + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
	};
	const count = document.querySelector(".question-content .pick-count");
	let ground = count;
	while (
		ground &&
		toChannels(getComputedStyle(ground).backgroundColor).length === 4 &&
		toChannels(getComputedStyle(ground).backgroundColor)[3] === 0
	)
		ground = ground.parentElement;
	const [light, dark] = [
		toChannels(getComputedStyle(count).color),
		toChannels(getComputedStyle(ground).backgroundColor),
	]
		.map(luminance)
		.sort((a, b) => b - a);
	const marks = [
		...document.querySelectorAll(".question-content .choice-mark"),
	];
	const action = document.querySelector(".question-actions button");
	return {
		contrast: (light + 0.05) / (dark + 0.05),
		text: count.textContent,
		visible: count.checkVisibility(),
		checkboxes: marks.filter((mark) => mark.getAttribute("role") === "checkbox")
			.length,
		radios: marks.filter((mark) => mark.getAttribute("role") === "radio")
			.length,
		smallestTarget: Math.min(
			...marks.map((mark) =>
				Math.min(
					mark.getBoundingClientRect().width,
					mark.getBoundingClientRect().height,
				),
			),
		),
		actionDisabled: action.disabled,
		countBeforeChoices:
			count.compareDocumentPosition(
				document.querySelector(".question-content .choices"),
			) === Node.DOCUMENT_POSITION_FOLLOWING,
	};
}

let page;
describe("A question of two answers in the question window", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of WIDTHS) {
		it(
			'shows check boxes for the choices and "Pick 2" before them in a tone a reader needs, at ' +
				width,
			async () => {
				await openTable(page, OPEN_QUESTION, width);
				await page.js(FILL_THE_WINDOW(questionOfTwoAnswers([])));
				const found = await page.js(`(${readWindow})()`);
				assert.equal(found.text, "Pick 2");
				assert.equal(found.visible, true);
				assert.equal(found.countBeforeChoices, true);
				assert.equal(found.checkboxes, CHOICES.length);
				assert.equal(found.radios, 0);
				assert.ok(
					found.smallestTarget >= TARGET_AT_LEAST,
					"a choice is " + found.smallestTarget + " px across",
				);
				assert.ok(
					found.contrast >= CONTRAST_AT_LEAST,
					'"Pick 2" is at ' + found.contrast.toFixed(2) + ":1 on its ground",
				);
			},
		);
		for (const [picks, unavailable] of [
			[[], true],
			[["a"], true],
			[["a", "b"], false],
		]) {
			it(
				"leaves the action " +
					(unavailable ? "unavailable" : "available") +
					" with " +
					picks.length +
					" of 2 picked at " +
					width,
				async () => {
					await openTable(page, OPEN_QUESTION, width);
					await page.js(FILL_THE_WINDOW(questionOfTwoAnswers(picks)));
					assert.equal(
						(await page.js(`(${readWindow})()`)).actionDisabled,
						unavailable,
					);
				},
			);
		}
	}
});
