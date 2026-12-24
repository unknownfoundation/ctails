import {
	questionPool as pool,
	servicesByCardKey as SERVICES,
} from "../../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../../../src/shared/sources/source-links.mjs";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildMissedAnswersView } from "../../../../../../src/cloudballoon/features/quiz/managers/missed-answers-presentation.mjs";
import { question } from "../../../../../support/cloudballoon/fixtures.mjs";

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
	assert.match(missed, /class="missed-pick"><span>a<\/span>/);
	assert.match(missed, /class="missed-correct"><li><span>c<\/span>/);
	assert.doesNotMatch(missed, /<span>b<\/span>/);
});

const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

// a pick a report quotes: the missed question's pick for one wrong choice that has a statement of its own
const missedPickLine = (question, choice) => {
	const result = {
		byService: {},
		missed: [{ id: question.id, pickedIds: [choice.id] }],
		timed: [],
	};
	const { missed } = buildMissedAnswersView({
		result,
		questions: [question],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	return readTextContent(
		parseHtml(missed).children.flatMap(function find(node) {
			return node.attributes?.class === "missed-pick"
				? [node]
				: (node.children ?? []).flatMap(find);
		})[0],
	);
};
const hasOwnStatement = (choice) =>
	!choice.is_right &&
	choice.statement?.text &&
	choice.statement.text !== choice.text;
const wrongPicks = (ends) =>
	Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.flatMap((question) =>
			question.choices
				.filter((choice) => hasOwnStatement(choice) && ends(choice.text))
				.map((choice) => ({ question, choice })),
		);

it("a picked line puts the statement after a pick that ends a sentence without a colon, and after a pick that does not with one", () => {
	const [sentence] = wrongPicks((text) => /[.!?]$/.test(text));
	const [name] = wrongPicks((text) => !/[.!?]$/.test(text));
	assert.ok(sentence && name, "the data holds a wrong pick of each kind");
	assert.equal(
		missedPickLine(sentence.question, sentence.choice),
		sentence.choice.text + " " + sentence.choice.statement.text,
	);
	assert.equal(
		missedPickLine(name.question, name.choice),
		name.choice.text + ": " + name.choice.statement.text,
	);
});

// a missed question's report for one wrong pick, as markup
const missedMarkup = (question, choice) =>
	buildMissedAnswersView({
		result: {
			byService: {},
			missed: [{ id: question.id, pickedIds: [choice.id] }],
			timed: [],
		},
		questions: [question],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	}).missed;
const allQuestions = () =>
	Object.values(pool.parts).flatMap(({ questions }) => questions);
const wrongChoicesWithDifference = (question) =>
	question.choices.filter(
		(choice) => !choice.is_right && choice.difference?.text,
	);
const rightStatementsOf = (question) =>
	question.choices
		.filter((choice) => choice.is_right)
		.flatMap((choice) => [choice.statement?.text, choice.text]);

it("a missed question's difference is not said again where the right answer's own line already says it", () => {
	const repeating = allQuestions().flatMap((question) =>
		wrongChoicesWithDifference(question)
			.filter((choice) =>
				rightStatementsOf(question).includes(choice.difference.text),
			)
			.map((choice) => ({ question, choice })),
	);
	assert.ok(
		repeating.length > 0,
		"the data holds a wrong choice whose difference is the right answer's line",
	);
	for (const { question, choice } of repeating.slice(0, 5)) {
		const markup = missedMarkup(question, choice);
		assert.doesNotMatch(
			markup,
			/The difference:/,
			question.id + " " + choice.id,
		);
		assert.equal(
			markup.split(choice.difference.text.replace(/&/g, "&amp;")).length - 1,
			1,
			"the line stands once: " + question.id,
		);
	}
});

it("a missed answer keeps a distinct difference without a caption", () => {
	const distinct = allQuestions().flatMap((question) =>
		wrongChoicesWithDifference(question)
			.filter(
				(choice) =>
					!rightStatementsOf(question).includes(choice.difference.text),
			)
			.map((choice) => ({ question, choice })),
	);
	assert.ok(distinct.length > 0);
	const { question, choice } = distinct[0];
	const detail = missedMarkup(question, choice);
	assert.doesNotMatch(detail, /The difference:/);
	assert.ok(detail.includes(formatHtmlText(choice.difference.text)));
});

it("a missed two-answer review places evidence under each correct choice without repeating its name", () => {
	const question = pool.parts.compute.questions.find(
		(record) => record.id === "aws-batch/purpose-3#component-to-job",
	);
	const right = question.choices.filter((choice) => choice.is_right);
	const picked = question.choices.find((choice) => !choice.is_right).id;
	const result = {
		byService: {},
		missed: [{ id: question.id, pickedIds: [picked] }],
		timed: [],
	};
	const view = buildMissedAnswersView({
		result,
		questions: [question],
		services: SERVICES,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	const tree = parseHtml(view.missed);
	const [correct] = byClass(tree, "missed-correct");
	for (const [index, row] of correct.children.entries()) {
		assert.match(readTextContent(row), new RegExp("^" + right[index].text));
		assert.equal(readTextContent(tree).split(right[index].text).length, 2);
		assert.equal(byClass(row, "source-link").length, 2);
	}
});
