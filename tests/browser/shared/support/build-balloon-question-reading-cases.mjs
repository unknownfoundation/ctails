import assert from "node:assert/strict";

export const buildBalloonQuestionReadingCases = ({
	opened,
	at,
	questionShown,
	page,
	kindWords: caseKindWords,
	onePixel: caseOnePixel,
	halfPixel: caseHalfPixel,
}) => [
	[
		"the question and its verdict show no kind of question, and the line of progress stands whole",
		async () => {
			for (const state of [
				"?screen=question",
				"?screen=question&state=right",
			]) {
				await opened(at(state), questionShown);
				const shown = await page.read((words) => {
					const head = document.querySelector(
						".question.is-current .question-head",
					);
					const progress = head.querySelector(".question-where");
					return {
						text: document.body.innerText,
						kinds: document.querySelectorAll(
							".question.is-current .kind, .question.is-current [data-kind]",
						).length,
						headHeight: head.getBoundingClientRect().height,
						progressHeight: progress.getBoundingClientRect().height,
						words: words.filter((word) =>
							document.body.innerText.includes(word),
						),
					};
				}, caseKindWords);
				assert.deepEqual(
					shown.words,
					[],
					`${state}: a kind's name is on the page`,
				);
				assert.equal(shown.kinds, 0, `${state}: a kind's mark is on the card`);
				assert.ok(
					Math.abs(shown.headHeight - shown.progressHeight) <= caseOnePixel,
					state +
						": the row of progress leaves a hole " +
						shown.headHeight +
						" against " +
						shown.progressHeight,
				);
			}
		},
	],
	[
		"the text of a sentence choice stands beside its mark, not under it, at every width",
		async () => {
			await opened(at("?screen=question"), questionShown);
			const choices = await page.read(() =>
				[
					...document.querySelectorAll(
						".question.is-current .choice.is-sentence",
					),
				].map((choice) => {
					const mark = choice
							.querySelector(".choice-mark")
							.getBoundingClientRect(),
						text = choice.querySelector(".choice-text").getBoundingClientRect();
					return {
						markBottom: mark.bottom,
						markRight: mark.right,
						textTop: text.top,
						textLeft: text.left,
					};
				}),
			);
			assert.ok(choices.length > 0, "the question has no sentence choice");
			for (const choice of choices) {
				assert.ok(
					choice.textLeft >= choice.markRight - caseHalfPixel,
					"the text starts before the mark ends",
				);
				assert.ok(
					choice.textTop < choice.markBottom,
					"the text starts at " +
						choice.textTop +
						", under the mark that ends at " +
						choice.markBottom,
				);
			}
		},
	],
	[
		"a running question shows no control that changes the time",
		async () => {
			await opened(at("?screen=question&seconds-left=10"), questionShown);
			const controls = await page.read(() => ({
				inTimer: document.querySelectorAll(".question.is-current .timer button")
					.length,
				extra: [
					...document.querySelectorAll(".question.is-current button"),
				].filter((button) => /^\+\s*\d+\s*s$/.test(button.textContent.trim()))
					.length,
			}));
			assert.deepEqual(controls, { inTimer: 0, extra: 0 });
		},
	],
	[
		"Set the quiz holds no list of service groups and no fold",
		async () => {
			await opened(
				at("?screen=setup&area=storage"),
				() =>
					document.querySelector(
						"#dialog-set [data-do=start]:not(:disabled)",
					) !== null,
			);
			const window = await page.read(() => ({
				folds: document.querySelectorAll(
					"#dialog-set details, #dialog-set .set-groups, #dialog-set ul, #dialog-set ol",
				).length,
				name: document
					.querySelector("#dialog-set .set-name")
					.textContent.trim(),
				settings: document.querySelectorAll("#dialog-set fieldset").length,
			}));
			assert.equal(window.folds, 0);
			assert.ok(
				window.name.length > 0 && window.settings >= 1,
				"the window still names the area and holds its settings",
			);
		},
	],
];
