import assert from "node:assert/strict";
import { it } from "node:test";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import { questionPool as pool } from "../../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import { servicesByCardKey as SERVICES } from "../../../../../../src/cloudballoon/build/content/read-quiz-data.mjs";
import { buildAnswerLinks } from "../../../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import {
	buildQuestionView,
	buildRenderedVerdictLinks,
} from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../../src/shared/build/html.mjs";
import { renderChoiceFace } from "../../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { resolveSourcePageAddress } from "../../../../../../src/shared/sources/source-addresses.mjs";
import { renderSourceLinks } from "../../../../../../src/shared/sources/source-links.mjs";
import { buildAnswerSourceLinks } from "../../../../../../src/shared/sources/source-policy.mjs";

const THREAD_PAGES_PATTERN = /\.thread\[\d+\]\.pages\[\d+\]$/;

const JOB_QUEUE_PATTERN = /Job queue/;

const MANAGED_COMPUTE_ENVIRONMENTS_PATTERN = /Managed compute environments/;

const CLASS_SOURCE_LINKS_PATTERN = /class="source-links"/;

const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

it("a wrong choice that rests on a page other than the right answer's keeps that one AWS page link, marked as its own, and repeats none of the right answer's", () => {
	const linksOf = (currentQuestion, targetIndex) =>
		byClass(
			parseHtml(
				renderSourceLinks({
					sources: buildAnswerSourceLinks(
						buildAnswerLinks({
							question: currentQuestion,
							index: targetIndex,
							services: SERVICES,
						}),
					),
					word: formatWord,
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
	assert.equal(link.attributes.rel, "noopener noreferrer");
});

const assertExplanationLinks = ({
	currentQuestion,
	index,
	choice,
	explanation,
}) => {
	const html = renderSourceLinks({
		sources: buildAnswerSourceLinks(
			buildAnswerLinks({
				question: currentQuestion,
				index,
				explanation,
				services: SERVICES,
			}),
		),
		word: formatWord,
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
				link.attributes.rel === "noopener noreferrer",
		),
	);
};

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
			const html = renderSourceLinks({
				sources: buildAnswerSourceLinks(
					buildAnswerLinks({
						question: currentQuestion,
						index,
						services: SERVICES,
					}),
				),
				word: formatWord,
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
		renderSourceLinks({
			sources: buildAnswerSourceLinks(
				buildAnswerLinks({
					question: currentQuestion,
					index: right,
					services: SERVICES,
				}),
			),
			word: formatWord,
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
