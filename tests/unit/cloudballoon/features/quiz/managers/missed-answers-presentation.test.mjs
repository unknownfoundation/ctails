import assert from "node:assert/strict";
import { it } from "node:test";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import { questionPool as pool } from "../../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import { servicesByCardKey as SERVICES } from "../../../../../../src/cloudballoon/build/content/read-quiz-data.mjs";
import { buildMissedAnswersView } from "../../../../../../src/cloudballoon/features/quiz/managers/missed-answers-presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../../../src/shared/sources/source-links.mjs";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const CLASS_MISSED_PICK_SPAN_PATTERN = /class="missed-pick"><span>a<\/span>/;

const CLASS_MISSED_CORRECT_LI_PATTERN =
	/class="missed-correct"><li><span>c<\/span>/;

const SPAN_PATTERN = /<span>b<\/span>/;

const TEXT_PATTERN = /[.!?]$/;

const DIFFERENCE_PATTERN = /The difference:/;

it("shows only the recorded picked choice and the correct choice for a missed question", () => {
	const fixture = question("one");
	const { missed } = buildMissedAnswersView({
		result: { missed: [{ id: "one", pickedIds: ["a"] }], timed: [] },
		questions: [fixture],
		services: {},
		formatWord: () => "",
		escape: (value) => value,
		render: () => "",
	});
	assert.match(missed, CLASS_MISSED_PICK_SPAN_PATTERN);
	assert.match(missed, CLASS_MISSED_CORRECT_LI_PATTERN);
	assert.doesNotMatch(missed, SPAN_PATTERN);
});

const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

// a pick a report quotes: the missed question's pick for one wrong choice that has a statement of its own
const missedPickLine = (currentQuestion, choice) => {
	const result = {
		missed: [{ id: currentQuestion.id, pickedIds: [choice.id] }],
		timed: [],
	};
	const { missed } = buildMissedAnswersView({
		result,
		questions: [currentQuestion],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	const find = (node) => {
		return node.attributes?.class === "missed-pick"
			? [node]
			: (node.children ?? []).flatMap(find);
	};
	return readTextContent(parseHtml(missed).children.flatMap(find)[0]);
};

const hasOwnStatement = (choice) =>
	!choice.is_right &&
	choice.statement?.text &&
	choice.statement.text !== choice.text;

const wrongPicks = (ends) =>
	Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.flatMap((currentQuestion) =>
			currentQuestion.choices
				.filter((choice) => hasOwnStatement(choice) && ends(choice.text))
				.map((choice) => ({ question: currentQuestion, choice })),
		);

it("a picked line puts the statement after a pick that ends a sentence without a colon, and after a pick that does not with one", () => {
	const [sentence] = wrongPicks((text) => TEXT_PATTERN.test(text));
	const [name] = wrongPicks((text) => !TEXT_PATTERN.test(text));
	assert.ok(sentence && name, "the data holds a wrong pick of each kind");
	assert.equal(
		missedPickLine(sentence.question, sentence.choice),
		`${sentence.choice.text} ${sentence.choice.statement.text}`,
	);
	assert.equal(
		missedPickLine(name.question, name.choice),
		`${name.choice.text}: ${name.choice.statement.text}`,
	);
});

// a missed question's report for one wrong pick, as markup
const missedMarkup = (currentQuestion, choice) =>
	buildMissedAnswersView({
		result: {
			missed: [{ id: currentQuestion.id, pickedIds: [choice.id] }],
			timed: [],
		},
		questions: [currentQuestion],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	}).missed;

const allQuestions = () =>
	Object.values(pool.parts).flatMap(({ questions }) => questions);

const wrongChoicesWithDifference = (currentQuestion) =>
	currentQuestion.choices.filter(
		(choice) => !choice.is_right && choice.difference?.text,
	);

const rightStatementsOf = (currentQuestion) =>
	currentQuestion.choices
		.filter((choice) => choice.is_right)
		.flatMap((choice) => [choice.statement?.text, choice.text]);

it("a missed question's difference is not said again where the right answer's own line already says it", () => {
	const repeating = allQuestions().flatMap((currentQuestion) =>
		wrongChoicesWithDifference(currentQuestion)
			.filter((choice) =>
				rightStatementsOf(currentQuestion).includes(choice.difference.text),
			)
			.map((choice) => ({ question: currentQuestion, choice })),
	);
	assert.ok(
		repeating.length > 0,
		"the data holds a wrong choice whose difference is the right answer's line",
	);
	for (const { question: currentQuestion, choice } of repeating.slice(0, 5)) {
		const markup = missedMarkup(currentQuestion, choice);
		assert.doesNotMatch(
			markup,
			DIFFERENCE_PATTERN,
			`${currentQuestion.id} ${choice.id}`,
		);
		assert.equal(
			markup.split(choice.difference.text.replace(/&/g, "&amp;")).length - 1,
			1,
			`the line stands once: ${currentQuestion.id}`,
		);
	}
});

it("a missed answer keeps a distinct difference without a caption", () => {
	const distinct = allQuestions().flatMap((currentQuestion) =>
		wrongChoicesWithDifference(currentQuestion)
			.filter(
				(selectedChoice) =>
					!rightStatementsOf(currentQuestion).includes(
						selectedChoice.difference.text,
					),
			)
			.map((selectedChoice) => ({
				question: currentQuestion,
				choice: selectedChoice,
			})),
	);
	assert.ok(distinct.length > 0);
	const { question: observedQuestion, choice } = distinct[0];
	const detail = missedMarkup(observedQuestion, choice);
	assert.doesNotMatch(detail, DIFFERENCE_PATTERN);
	assert.ok(detail.includes(formatHtmlText(choice.difference.text)));
});

it("a missed two-answer review places evidence under each correct choice without repeating its name", () => {
	const currentQuestion = pool.parts.compute.questions.find(
		(record) => record.id === "aws-batch/purpose-3#component-to-job",
	);
	const right = currentQuestion.choices.filter((choice) => choice.is_right);
	const picked = currentQuestion.choices.find((choice) => !choice.is_right).id;
	const result = {
		missed: [{ id: currentQuestion.id, pickedIds: [picked] }],
		timed: [],
	};
	const view = buildMissedAnswersView({
		result,
		questions: [currentQuestion],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	const tree = parseHtml(view.missed);
	const [correct] = byClass(tree, "missed-correct");
	for (const [index, row] of correct.children.entries()) {
		assert.match(readTextContent(row), new RegExp(`^${right[index].text}`));
		assert.equal(readTextContent(tree).split(right[index].text).length, 2);
		assert.equal(byClass(row, "source-link").length, 2);
	}
});
