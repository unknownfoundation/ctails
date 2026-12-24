import {
	questionPool as pool,
	servicesByCardKey as SERVICES,
} from "../../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { renderSourceLinks } from "../../../../../../src/shared/sources/source-links.mjs";
import { resolveSourcePageAddress } from "../../../../../../src/shared/sources/source-addresses.mjs";
// What a question shows before the answer and what its verdict adds: the marks by the number of right answers, the count
// to pick, the reason a choice cannot be pressed once the picks are made, and the value of each choice that is a type.
import {
	listSourceNames,
	resolveSourceUrl,
} from "../../../../../../scripts/shared/testing/roots.mjs";
import { renderChoiceFace } from "../../../../../../src/shared/controls/render-choice-face.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
	answerLinks,
	buildQuestionView,
	buildRenderedVerdictLinks,
} from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { renderFactLines } from "../../../../../../src/cloudballoon/features/quiz/views/question-markup.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const THREAD_PAGES_PATTERN = /\.thread\[\d+\]\.pages\[\d+\]$/;
const JOB_QUEUE_PATTERN = /Job queue/;
const MANAGED_COMPUTE_ENVIRONMENTS_PATTERN = /Managed compute environments/;
const CLASS_SOURCE_LINKS_PATTERN = /class="source-links"/;

const AREAS = new URL(
	"../../../../../../data/cloudballoon/areas/",
	import.meta.url,
);
const PICK_TWO_LABEL = "Pick 2";
const PICKS_MADE_REASON = "Put a pick back to choose this";
const ATTRIBUTE_LABEL = "Designed for";
const FAST_VALUE = "workloads where speed matters";
const BURST_VALUE = "migrate, back up, or burst";
const view = (changed) =>
	buildQuestionView({
		renderFace: renderChoiceFace,
		question: changed,
		order: changed.choices.map((choice) => choice.id),
		services: {},
		formatWord,
		escape: formatHtmlText,
	});
const textOf = (markup) => markup.replace(/<[^>]+>/g, "");
const pairOf = () =>
	question("two", {
		choices: question("two").choices.map((choice) => ({
			...choice,
			is_right: choice.id !== "a",
		})),
	});
// three types of one service: each choice is a name, and each has the value of the attribute the question rests on
const typesOf = () =>
	question("types", {
		choice_kind: "name",
		choices: [
			["a", FAST_VALUE],
			["b", BURST_VALUE],
			["c", "a value of the third"],
		].map(([id, value]) => ({
			id,
			subject: id,
			text: `Type ${id}`,
			is_right: id === "a",
			statement: null,
			difference: null,
			facts: [{ label: ATTRIBUTE_LABEL, text: value }],
		})),
	});

function questionsWithValues() {
	return listSourceNames(AREAS)
		.flatMap(
			(file) =>
				JSON.parse(readFileSync(resolveSourceUrl(new URL(file, AREAS)), "utf8"))
					.questions,
		)
		.filter((candidate) =>
			candidate.choices.some((choice) => choice.facts.length),
		);
}

describe("The question as it is drawn", () => {
	it("gives a question of one answer round radio marks in a radio group, no count to pick and no reason to put a pick back", () => {
		const drawn = view(question("one"));
		assert.equal(drawn.groupRole, "radiogroup");
		assert.equal(drawn.pickCount, "");
		assert.equal(drawn.choices.match(/role="radio"/g).length, 3);
		assert.ok(!drawn.choices.includes('role="checkbox"'));
		assert.ok(!drawn.choices.includes(PICKS_MADE_REASON));
	});

	it('gives a question of two answers check boxes in a group and the count to pick, "Pick 2"', () => {
		const drawn = view(pairOf());
		assert.equal(drawn.groupRole, "group");
		assert.equal(drawn.choices.match(/role="checkbox"/g).length, 3);
		assert.ok(!drawn.choices.includes('role="radio"'));
		assert.equal(textOf(drawn.pickCount), PICK_TWO_LABEL);
	});

	it("shows the choices of a question of types as their names alone, with no value and no attribute name before the answer", () => {
		const drawn = view(typesOf());
		assert.equal(textOf(drawn.choices), "Type aType bType c");
		assert.ok(!drawn.choices.includes('class="choice-fact"'));
	});

	it("gives each type in the verdict its value in one line, with the attribute's name before it", () => {
		const asked = typesOf();
		const lines = asked.choices.map((_, index) =>
			textOf(
				renderFactLines({
					question: asked,
					index,
					formatWord,
					escape: formatHtmlText,
				}),
			),
		);
		assert.deepEqual(lines, [
			`${ATTRIBUTE_LABEL}: ${FAST_VALUE}`,
			`${ATTRIBUTE_LABEL}: ${BURST_VALUE}`,
			`${ATTRIBUTE_LABEL}: a value of the third`,
		]);
	});

	it("shows the choices of every question of the data that carries values as their names alone, and each gives its values after the answer", () => {
		const questions = questionsWithValues();
		assert.ok(questions.length > 0, "no question of the data carries values");
		for (const carrying of questions) {
			const drawn = view(carrying).choices;
			assert.ok(
				!drawn.includes('class="choice-fact"'),
				`${carrying.id}: a value stands before the answer`,
			);
			carrying.choices.forEach((choice, index) => {
				for (const fact of choice.facts)
					assert.ok(
						!drawn.includes(formatHtmlText(fact.label)),
						`${carrying.id}: the name of an attribute stands before the answer`,
					);
				const lines = textOf(
					renderFactLines({
						question: carrying,
						index,
						formatWord,
						escape: formatHtmlText,
					}).replace(/<\/p>/g, "\n"),
				).trim();
				assert.equal(
					lines,
					choice.facts
						.map(
							(fact) =>
								`${formatHtmlText(fact.label)}: ${formatHtmlText(fact.text)}`,
						)
						.join("\n"),
					`${carrying.id} ${choice.id}`,
				);
			});
		}
	});
});

const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

it("a wrong choice that rests on a page other than the right answer's keeps that one AWS page link, marked as its own, and repeats none of the right answer's", () => {
	const linksOf = (currentQuestion, targetIndex) =>
		byClass(
			parseHtml(
				answerLinks({
					question: currentQuestion,
					index: targetIndex,
					services: SERVICES,
					word: formatWord,
					render: renderSourceLinks,
					escape: formatHtmlText,
				}),
			),
			"source-link",
		);
	const isOnlyADifferentPage = (currentQuestion, targetIndex) => {
		const links = linksOf(currentQuestion, targetIndex);
		const right = linksOf(
			currentQuestion,
			currentQuestion.choices.findIndex((choice) => choice.is_right),
		);
		return (
			links.length === 1 &&
			readTextContent(links[0]) === "AWS page" &&
			right.every(
				(targetLink) => targetLink.attributes.href !== links[0].attributes.href,
			)
		);
	};
	const chosen = Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.flatMap((currentQuestion) =>
			currentQuestion.choices.flatMap((choice, targetIndex) =>
				!choice.is_right &&
				choice.statement?.text &&
				isOnlyADifferentPage(currentQuestion, targetIndex)
					? [{ question: currentQuestion, index: targetIndex }]
					: [],
			),
		)[0];
	assert.ok(
		chosen,
		"no question of the data has a wrong choice that differs from the right answer by its AWS page alone",
	);
	const { question: observedQuestion, index } = chosen;
	const [link] = linksOf(observedQuestion, index);
	const rightLinks = linksOf(
		observedQuestion,
		observedQuestion.choices.findIndex((choice) => choice.is_right),
	);
	assert.deepEqual(
		rightLinks.map(readTextContent),
		["Cloud Soup", "AWS page"],
		"the right answer carries both links",
	);
	assert.ok(
		!rightLinks.some((right) => right.attributes.href === link.attributes.href),
		"the right answer's page link is repeated",
	);
	const line = observedQuestion.thread.find(
		(entry) =>
			entry.pointer === observedQuestion.choices[index].statement.pointer,
	);
	assert.ok(
		line.pages.map(resolveSourcePageAddress).includes(link.attributes.href),
	);
	assert.match(link.attributes["data-stands-on"], THREAD_PAGES_PATTERN);
	assert.ok(link.attributes["data-field-aria"]);
	assert.equal(link.attributes.target, "_blank");
	assert.equal(link.attributes.rel, "noopener");
});

function assertExplanationLinks({
	currentQuestion,
	index,
	choice,
	explanation,
}) {
	const html = answerLinks({
		question: currentQuestion,
		index,
		explanation,
		services: SERVICES,
		word: formatWord,
		render: renderSourceLinks,
		escape: formatHtmlText,
	});
	const links = byClass(parseHtml(html), "source-link");
	if (choice.is_right)
		assert.deepEqual(
			links.map(readTextContent),
			["Cloud Soup", "AWS page"],
			choice.id,
		);
	else
		assert.ok(
			links
				.map(readTextContent)
				.every((text) => ["Cloud Soup", "AWS page"].includes(text)),
			choice.id,
		);
	const card = links.find(
		(link) => readTextContent(link) === "Cloud Soup",
	)?.attributes;
	const page = links.find(
		(link) => readTextContent(link) === "AWS page",
	)?.attributes;
	const position = currentQuestion.thread.findIndex(
		(line) => line.pointer === choice[explanation].pointer,
	);
	const { pages } = currentQuestion.thread[position];
	if (page) {
		const prefix = `${currentQuestion.field}.thread[${position}].pages[`;
		const provenance = page["data-stands-on"];
		assert.ok(
			provenance.startsWith(prefix) && provenance.endsWith("]"),
			choice.id,
		);
		const recorded = pages[Number(provenance.slice(prefix.length, -1))];
		assert.ok(recorded, choice.id);
		assert.equal(page.href, resolveSourcePageAddress(recorded), choice.id);
		assert.ok(!page.href.includes("#"), choice.id);
		const field = explanation === "difference" ? "difference.text" : "text";
		assert.equal(
			page["data-field-aria"],
			`${currentQuestion.field}.choices[${index}].${field}`,
		);
	}
	if (card) assert.ok(card["data-field-aria"]);
	assert.ok(
		links.every(
			(link) =>
				link.attributes.target === "_blank" &&
				link.attributes.rel === "noopener",
		),
	);
}

it("each link under an explanation leads to its own recorded AWS page or registered card", () => {
	const questions = Object.values(pool.parts).flatMap(
		({ questions: areaQuestions }) => areaQuestions,
	);
	for (const currentQuestion of questions) {
		for (const [index, choice] of currentQuestion.choices.entries()) {
			for (const explanation of ["statement", "difference"]) {
				if (!choice[explanation]?.text) continue;
				assertExplanationLinks({ currentQuestion, index, choice, explanation });
			}
		}
	}
});

it("two facts about the same service keep distinguishable AWS link names when they stand on the same page", () => {
	const record = pool.parts.compute.questions.find(
		(currentQuestion) =>
			currentQuestion.id === "aws-batch/purpose-3#component-to-job",
	);
	const aws = (currentQuestion) =>
		[0, 1].map((index) => {
			const html = answerLinks({
				question: currentQuestion,
				index,
				services: SERVICES,
				word: formatWord,
				render: renderSourceLinks,
				escape: formatHtmlText,
			});
			return byClass(parseHtml(html), "source-link")[1].attributes;
		});
	const [queue, compute] = aws(record);
	assert.match(queue["aria-label"], JOB_QUEUE_PATTERN);
	assert.match(compute["aria-label"], MANAGED_COMPUTE_ENVIRONMENTS_PATTERN);
	assert.equal(
		queue.href,
		"https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html",
	);
	assert.equal(compute.href, queue.href);
	const reordered = {
		...record,
		thread: record.thread.map((line) => ({
			...line,
			pages: [...line.pages].reverse(),
		})),
	};
	assert.deepEqual(
		aws(reordered).map((link) => link.href),
		[queue.href, compute.href],
	);
});

it("a missing evidence pointer fails and a recorded pointer without pages keeps only its card", () => {
	const currentQuestion = structuredClone(
		pool.parts.storage.questions.find(
			(record) => record.id === "amazon-efs-shared-nfs-service",
		),
	);
	const right = currentQuestion.choices.findIndex((choice) => choice.is_right);
	const source = () =>
		answerLinks({
			question: currentQuestion,
			index: right,
			services: SERVICES,
			word: formatWord,
			render: renderSourceLinks,
			escape: formatHtmlText,
		});
	const position = currentQuestion.thread.findIndex(
		(line) => line.pointer === currentQuestion.choices[right].statement.pointer,
	);
	const pointer = currentQuestion.choices[right].statement.pointer;
	currentQuestion.thread[position].pages = [];
	const [card, page] = byClass(parseHtml(source()), "source-link");
	assert.ok(card);
	assert.equal(page, undefined);
	currentQuestion.thread.splice(position, 1);
	assert.throws(
		source,
		new RegExp(pointer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
	);
});

it("a choice and an identical explanation share one line and retain their available evidence", () => {
	const questions = pool.parts["developer-tools"].questions;
	const currentQuestion = questions.find((record) =>
		record.choices.some(
			(selectedChoice) =>
				selectedChoice.text === selectedChoice.statement?.text,
		),
	);
	assert.ok(currentQuestion);
	const index = currentQuestion.choices.findIndex(
		(selectedChoice) => selectedChoice.text === selectedChoice.statement?.text,
	);
	const choice = currentQuestion.choices[index];
	const markup = buildQuestionView({
		renderFace: renderChoiceFace,
		question: currentQuestion,
		order: [choice.id],
		formatWord,
		escape: formatHtmlText,
		services: SERVICES,
		staticReading: true,
		render: renderSourceLinks,
	}).choices;
	const currentView = parseHtml(markup);
	assert.equal(byClass(currentView, "choice-say").length, 0);
	assert.equal(byClass(currentView, "choice-explanation").length, 1);
	assert.equal(choice.is_right, false);
	assert.deepEqual(byClass(currentView, "source-link").map(readTextContent), [
		"AWS page",
	]);
});

it("a verdict keeps the named paired-service sources in the ordinary row with Search the web last", () => {
	const currentQuestion = Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.find(({ id }) => id === "amazon-opensearch-service/use-2#compose");
	assert.ok(currentQuestion);
	const correct = currentQuestion.choices.filter((choice) => choice.is_right);
	const links = buildRenderedVerdictLinks({
		question: currentQuestion,
		order: currentQuestion.choices.map(({ id }) => id),
		verdict: { outcome: "right", pickedIds: correct.map(({ id }) => id) },
		services: SERVICES,
		render: renderSourceLinks,
		word: formatWord,
		escape: formatHtmlText,
	});

	const last = links.get(currentQuestion.choices.indexOf(correct.at(-1)));
	assert.match(last, CLASS_SOURCE_LINKS_PATTERN);
	const sourceLinks = byClass(parseHtml(last), "source-link");
	assert.ok(sourceLinks.length > 1);
	assert.equal(readTextContent(sourceLinks.at(-1)), "Search the web");
});
