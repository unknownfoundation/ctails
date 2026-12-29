import assert from "node:assert/strict";

const buildChoicesQuestionTypesAreNamesCases = ({
	opened,
	at,
	questionShown,
	page,
	caseChoicesOfAQuestion,
	caseMatchTextPattern,
	shapeOfChoices,
	caseHalfPixel,
}) => [
	[
		"the choices of a question of types are names alone before the answer, and each choice gives its value after it",
		async () => {
			await opened(at("?screen=question&example=type-answers"), questionShown);
			const before = await page.read(() => ({
				facts: document.querySelectorAll(
					".question.is-current .choice-fact, .question.is-current .fact-head",
				).length,
				text: document.querySelector(".question.is-current").innerText,
			}));
			assert.equal(
				before.facts,
				0,
				"a value or the attribute's label is in the question before the answer",
			);
			await page.pointer(".question.is-current .choice");
			await page.until(
				() =>
					document.querySelector(".question.is-current.has-verdict") !== null,
				"no verdict",
			);
			const after = await page.read(() =>
				[
					...document.querySelectorAll(
						".question.is-current .choice-explanation",
					),
				].map((explanation) =>
					[...explanation.querySelectorAll(".choice-fact")].map((line) =>
						line.innerText.trim(),
					),
				),
			);
			assert.equal(
				after.length,
				caseChoicesOfAQuestion,
				"a verdict for each of the three choices",
			);
			for (const lines of after) {
				assert.equal(lines.length, 1);
				assert.match(
					lines[0],
					caseMatchTextPattern,
					"the value reads with the attribute's name before it, in one line",
				);
				assert.ok(
					!before.text.includes(lines[0].split(": ")[0]),
					"the attribute's label was on the page before the answer",
				);
			}
		},
	],
	[
		"a question of two answers shows square marks that a screen reader hears as check boxes, and one of one answer round radio marks",
		async () => {
			await opened(
				at(
					"?screen=question&state=picked&example=two-answers&answers-picked=1",
				),
				questionShown,
			);
			const pair = await page.read(shapeOfChoices);
			await opened(at("?screen=question"), questionShown);
			const single = await page.read(shapeOfChoices);
			assert.ok(pair.count >= 2 && single.count >= 2);
			assert.deepEqual(pair.roles, Array(pair.count).fill("checkbox"));
			assert.deepEqual(single.roles, Array(single.count).fill("radio"));
			assert.ok(
				pair.marks.every(
					(mark) => mark.radius < mark.height / 2 - caseHalfPixel,
				),
				`a check box mark is square: ${JSON.stringify(pair.marks)}`,
			);
			assert.ok(
				single.marks.every(
					(mark) => mark.radius >= mark.height / 2 - caseHalfPixel,
				),
				`a radio mark is round: ${JSON.stringify(single.marks)}`,
			);
		},
	],
];

const buildQuestionTwoAnswersSaysPickCases = ({
	opened,
	at,
	questionShown,
	page,
}) => [
	[
		'a question of two answers says "Pick 2" before the choices, and a question of one answer has no label',
		async () => {
			await opened(
				at(
					"?screen=question&state=picked&example=two-answers&answers-picked=1",
				),
				questionShown,
			);
			const pair = await page.read(() => {
				const label = document.querySelector(
					".question.is-current .pick-count",
				);
				const choices = document.querySelector(".question.is-current .choices");
				return {
					text: label?.checkVisibility() ? label.innerText.trim() : null,
					before: label
						? (Math.floor(
								label.compareDocumentPosition(choices) /
									Node.DOCUMENT_POSITION_FOLLOWING,
							) %
								2) *
							Node.DOCUMENT_POSITION_FOLLOWING
						: 0,
				};
			});
			assert.equal(pair.text, "Pick 2");
			assert.ok(pair.before, "the label stands before the choices");
			await opened(at("?screen=question"), questionShown);
			assert.equal(
				await page.read(
					() =>
						document
							.querySelector(".question.is-current .pick-count")
							?.checkVisibility() ?? false,
				),
				false,
			);
		},
	],
	[
		"the action of a question of two answers is not available with one pick and is with two",
		async () => {
			await opened(
				at(
					"?screen=question&state=picked&example=two-answers&answers-picked=1",
				),
				questionShown,
			);
			const isReady = () =>
				document
					.querySelector(".question.is-current .confirm-two")
					.getAttribute("aria-disabled") === "false";
			assert.equal(
				await page.read(isReady),
				false,
				"Confirm is ready with one pick",
			);
			await page.read(() =>
				document
					.querySelector(".question.is-current .choice[aria-checked=false]")
					.scrollIntoView({ block: "center" }),
			);
			await page.pointer(".question.is-current .choice[aria-checked=false]");
			await page.until(
				isReady,
				"Confirm did not become available with two picks",
			);
		},
	],
	[
		"with two picks made a third is refused: the picks stay as they were and the rest are disabled",
		async () => {
			await opened(
				at("?screen=question&state=picked&example=two-answers"),
				questionShown,
			);
			const state = () =>
				page.read(() =>
					[...document.querySelectorAll(".question.is-current .choice")].map(
						(choice) => ({
							checked: choice.getAttribute("aria-checked"),
							disabled: choice.disabled,
						}),
					),
				);
			const before = await state();
			assert.equal(
				before.filter((choice) => choice.checked === "true").length,
				2,
			);
			const free = before.filter((choice) => choice.checked !== "true");
			assert.ok(
				free.length > 0 && free.every((choice) => choice.disabled),
				"a choice that is not picked can still be pressed",
			);
			assert.ok(
				before
					.filter((choice) => choice.checked === "true")
					.every((choice) => !choice.disabled),
				"a pick cannot be put back",
			);
		},
	],
];

export const buildBalloonChoiceWindowCases = ({
	opened,
	at,
	questionShown,
	page,
	choicesOfAQuestion: caseChoicesOfAQuestion,
	matchTextPattern: caseMatchTextPattern,
	shapeOfChoices,
	halfPixel: caseHalfPixel,
	questionsPattern: caseQuestionsPattern,
	questionsExpression: caseQuestionsExpression,
}) => [
	...buildChoicesQuestionTypesAreNamesCases({
		opened,
		at,
		questionShown,
		page,
		caseChoicesOfAQuestion,
		caseMatchTextPattern,
		shapeOfChoices,
		caseHalfPixel,
	}),
	...buildQuestionTwoAnswersSaysPickCases({ opened, at, questionShown, page }),
	[
		"a short quiz keeps Start ready with time options and no length count",
		async () => {
			await opened(
				at("?screen=setup&area=cost"),
				() =>
					document.querySelector(
						"#dialog-set [data-do=start]:not(:disabled)",
					) !== null,
			);
			const shown = await page.read(() => ({
				dialog: document.querySelector("#dialog-set").innerText,
				times: [
					...document.querySelectorAll("#dialog-set .time-choices label"),
				].map((option) => option.innerText.trim()),
				lengths: [
					...document.querySelectorAll(
						"#dialog-set .length-choices:not(.time-choices) .length-choice",
					),
				].filter((option) => option.checkVisibility()).length,
				row: [...document.querySelectorAll(".quiz-row")]
					.find((row) => row.dataset.area === "cost")
					?.querySelector(".quiz-count")
					.textContent.trim(),
			}));
			assert.equal(shown.lengths, 0);
			assert.doesNotMatch(shown.dialog, caseQuestionsPattern);
			assert.deepEqual(shown.times, ["1 min", "2 min", "3 min"]);
			assert.match(shown.row, caseQuestionsExpression);
		},
	],
];
