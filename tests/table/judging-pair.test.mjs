// node --test tests/table/judging-pair.test.mjs
// Where an answer is said aloud and the table marks it, "Missed" and "Right" stand in the order every action row of the family has: the
// action that says no at the start, the one that says yes at the end. The first uses the quiet role and the second uses the main role. Neither is chosen when the pair appears.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
// every game that shows the pair, with the address of its window after the answer is shown
const GAMES_WITH_THE_PAIR = [
	["Last card", "?state=shown&answers=aloud"],
	["Collect", "?game=collect&state=shown&answers=aloud"],
	["Ladder", "?game=ladder&state=shown&answers=aloud"],
	["Flash cards", "?game=flash&state=shown"],
];
const ORDER = ["wrong", "right"];
const ROUNDING = 1;

// run in the page: the pair as drawn, in the order of the document, with the ground of each and of the window's main action
function readPair() {
	const buttons = [
		...document.querySelectorAll(".question-actions [data-verdict-pick]"),
	];
	const ground = (button) =>
		getComputedStyle(button.querySelector("span")).backgroundColor;
	const box = (button) => {
		const { left, top, width, height } = button.getBoundingClientRect();
		const face = button.firstElementChild,
			words = document.createRange(),
			style = getComputedStyle(face);
		words.selectNodeContents(face);
		const natural =
			words.getBoundingClientRect().width +
			parseFloat(style.paddingLeft) +
			parseFloat(style.paddingRight);
		return { left, top, width, height, natural };
	};
	const roles = ["btn btn-quiet", "btn"].map((className) => {
		const probe = document.createElement("button");
		probe.className = className;
		probe.innerHTML = "<span></span>";
		document.querySelector(".question-actions").append(probe);
		const colour = ground(probe);
		probe.remove();
		return colour;
	});
	return {
		outcomes: buttons.map((button) => button.dataset.verdictPick),
		words: buttons.map((button) => button.textContent.trim()),
		boxes: buttons.map(box),
		grounds: buttons.map(ground),
		roles,
		pressed: buttons.filter(
			(button) =>
				button.getAttribute("aria-pressed") === "true" ||
				button === document.activeElement,
		).length,
		focusOn: document.activeElement?.id || document.activeElement?.tagName,
	};
}

let page;
describe("The pair of judgments, Missed and Right", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of WIDTHS)
		for (const [game, query] of GAMES_WITH_THE_PAIR) {
			it(
				game +
					" puts Missed first and Right last, as quiet and main actions with neither chosen, at " +
					width,
				async () => {
					await openTable(page, query, width);
					const pair = await page.js(`(${readPair})()`);
					assert.deepEqual(pair.outcomes, ORDER);
					assert.deepEqual(pair.words, ["Missed", "Right"]);
					const [missed, right] = pair.boxes;
					assert.ok(
						missed.left < right.left || missed.top < right.top,
						"Missed stands before Right on the row",
					);
					assert.ok(
						Math.abs(missed.top - right.top) <= ROUNDING &&
							Math.abs(missed.height - right.height) <= ROUNDING,
					);
					pair.boxes.forEach((box) => {
						assert.ok(Math.abs(box.width - box.natural) <= ROUNDING);
					});
					assert.notEqual(pair.roles[0], pair.roles[1]);
					assert.deepEqual(pair.grounds, pair.roles);
					assert.equal(
						pair.pressed,
						0,
						"neither is chosen or focused when the pair appears; the focus is on " +
							pair.focusOn,
					);
				},
			);
		}
});
