// Usage:
// The mark of a choice in the question window (the circle of one answer, the square of several) stands in the middle of its row, whatever
// number of lines the choice takes, in every state, at both widths.
import assert from "node:assert/strict";
import { test } from "./register-case.mjs";
import { loadPreviewPage } from "./load-preview-page.mjs";
import { buildTableBoardView as buildBoardView } from "../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { openTable } from "../../cloudforest/support/table-page.mjs";

export const registerChoiceMarkObservations = () => {
	const WIDTHS = [360, 1440];
	const OPEN_QUESTION = "?screen=table&game=last-card&state=question";
	const LINES = [1, 2, 3, 4];
	const CHOICES = ["a", "b", "c"];
	// one short word at a time, so the words reach each number of lines in turn
	const WORDS =
		"a sentence that goes on and on, as the answers of a question about a service do, and so fills line after line "
			.split(" ")
			.filter(Boolean);
	const AGREE_WITHIN = 1;
	// a choice of one answer, in the family of sentences and in the other family, and a choice of two answers with the picks made
	const KINDS = [
		["a choice of one answer in the family of sentences", "name-to-job", 1, []],
		["a choice of one answer in the other family", "pick-type", 1, []],
		["a choice of one answer picked", "pick-type", 1, ["a"]],
		[
			"a choice of two answers with the picks made",
			"name-to-job",
			2,
			["a", "b"],
		],
	];
	const FILL_THE_WINDOW = (view) => `(() => {
	  document.querySelector('.question-content').innerHTML = ${JSON.stringify(view.body)};
	  document.querySelector('.question-actions').innerHTML = ${JSON.stringify(view.actions)};
	})()`;

	const card = (family) => ({
		id: "card",
		suit: "what",
		kind: "which",
		rank: "5",
		print: "low",
		family,
		stripHidden: false,
		page: { service: "Service", prompt: { ask: "Which one?", clue: "" } },
		choiceLabels: { a: "A", b: "B", c: "C" },
	});
	const word = (key, slots) =>
		key === "question.pickCount" ? `Pick ${slots.n}` : key;
	const questionWith = (family, required, picks) => {
		const question = {
			id: "card",
			mode: "pick",
			choices: CHOICES,
			required,
			picks,
			revealed: false,
			judged: false,
		};
		const actions = CHOICES.map((choice) => ({ type: "pick", choice }));
		return buildBoardView({
			table: { game: "collect", question, results: [] },
			actions,
			cards: new Map([["card", card(family)]]),
			names: {},
			formatWord: word,
			escape: String,
			render: (parts) => parts,
		}).question();
	};

	// run in the page: grows the words of every choice to the given number of lines and gives, for each row, how far the middle of its mark
	// lies from the middle of the row
	const readMarkOffsets = (lines, words) => {
		return [...document.querySelectorAll(".question-content .choice-item")].map(
			(row) => {
				const text = row.querySelector(
					".choice-face > span:not(.visually-hidden)",
				);
				const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
				text.textContent = "x";
				for (
					let next = 0;
					Math.round(text.getBoundingClientRect().height / lineHeight) <
						lines && next < words.length * lines * lines;
					next++
				)
					text.textContent += ` ${words[next % words.length]}`;
				const mark = row.querySelector(".choice-mark").getBoundingClientRect();
				const face = row.querySelector(".choice-face").getBoundingClientRect();
				return {
					lines: Math.round(text.getBoundingClientRect().height / lineHeight),
					offset: (mark.top + mark.bottom) / 2 - (face.top + face.bottom) / 2,
				};
			},
		);
	};

	let page;
	test.describe("The mark of a choice in the question window", () => {
		test.beforeAll(async () => {
			page = await loadPreviewPage(process.env.FOREST_BROWSER_PORT);
		});
		test.afterAll(async () => {
			await page?.close();
		});
		const createStandsMiddleRowLineSCase =
			({ width, family, required, picks, lines }) =>
			async () => {
				await openTable({ page, query: OPEN_QUESTION, width });
				await page.js(FILL_THE_WINDOW(questionWith(family, required, picks)));
				const rows = await page.js(
					`(${readMarkOffsets})(${lines},${JSON.stringify(WORDS)})`,
				);
				assert.equal(rows.length, CHOICES.length);
				for (const row of rows) {
					assert.equal(row.lines, lines);
					assert.ok(
						Math.abs(row.offset) <= AGREE_WITHIN,
						`the mark is ${row.offset} px off the middle of its row`,
					);
				}
			};
		for (const width of WIDTHS)
			for (const [title, family, required, picks] of KINDS)
				for (const lines of LINES) {
					test(
						"stands in the middle of its row for " +
							title +
							" of " +
							lines +
							" line(s), at " +
							width,
						createStandsMiddleRowLineSCase({
							width,
							family,
							required,
							picks,
							lines,
						}),
					);
				}
	});
};
