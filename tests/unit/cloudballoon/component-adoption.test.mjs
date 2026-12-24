// The built templates carry the same controls and citations the live quiz uses.
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { renderSourceLinks } from "../../../src/shared/sources/source-links.mjs";
import { resolveSourcePageAddress } from "../../../src/shared/sources/source-addresses.mjs";
import {
	QUESTION_POOL as pool,
	REVIEW_CASES_BY_STATE as reviewCases,
	SERVICES_BY_CARD_KEY as SERVICES,
} from "../../../src/cloudballoon/pages/read-catalogue.mjs";
import { page } from "../../../src/cloudballoon/pages/page.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { say } from "../../../src/cloudballoon/pages/locales.mjs";
import {
	answerLinks,
	questionView,
} from "../../../src/cloudballoon/features/quiz/question-view.mjs";
import { reportView } from "../../../src/cloudballoon/features/quiz/report-view.mjs";

const tree = parse(page(undefined, PAGE_ASSETS));
const nodes = (root, test) => [...listMarkupNodes(root)].filter(test);
const byId = (id) => nodes(tree, (node) => node.attributes?.id === id)[0];
const byClass = (root, name) =>
	nodes(root, (node) => node.attributes?.class?.split(" ").includes(name));

it("the safe action is first in each native window with two actions", () => {
	for (const [id, order] of [
		["d-leave", ["stay", "leave"]],
		["d-set", ["back", "start"]],
	]) {
		const dialog = byId(id);
		assert.equal(dialog.name, "dialog");
		const [actions] = byClass(dialog, "dialog-sheet-actions");
		assert.deepEqual(
			nodes(actions, (node) => node.name === "button").map(
				(node) => node.attributes["data-do"],
			),
			order,
		);
	}
});

it("About reads inline with the family heading and its storage paragraph", () => {
	const about = byId("d-about");
	assert.equal(about.name, "dialog");
	assert.ok(Object.hasOwn(about.attributes, "open"));
	assert.equal(byId(about.attributes["aria-labelledby"]).name, "h2");
	assert.equal(byClass(about, "about-sheet-body").length, 1);
	assert.match(
		readTextContent(about),
		/Questions you answer right stay in this browser/,
	);
});

it("a wrong choice that rests on a page other than the right answer's keeps that one AWS page link, marked as its own, and repeats none of the right answer's", () => {
	const linksOf = (question, index) =>
		byClass(
			parse(
				answerLinks({
					question,
					index,
					services: SERVICES,
					word: say,
					render: renderSourceLinks,
					escape: formatHtmlText,
				}),
			),
			"source-link",
		);
	const isOnlyADifferentPage = (question, index) => {
		const links = linksOf(question, index);
		const right = linksOf(
			question,
			question.choices.findIndex((choice) => choice.is_right),
		);
		return (
			links.length === 1 &&
			readTextContent(links[0]) === "AWS page" &&
			right.every((link) => link.attributes.href !== links[0].attributes.href)
		);
	};
	const chosen = Object.values(pool.parts)
		.flatMap(({ questions }) => questions)
		.flatMap((question) =>
			question.choices.flatMap((choice, index) =>
				!choice.is_right &&
				choice.statement?.text &&
				isOnlyADifferentPage(question, index)
					? [{ question, index }]
					: [],
			),
		)[0];
	assert.ok(
		chosen,
		"no question of the data has a wrong choice that differs from the right answer by its AWS page alone",
	);
	const { question, index } = chosen;
	const [link] = linksOf(question, index);
	const rightLinks = linksOf(
		question,
		question.choices.findIndex((choice) => choice.is_right),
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
	const line = question.thread.find(
		(entry) => entry.pointer === question.choices[index].statement.pointer,
	);
	assert.ok(
		line.pages.map(resolveSourcePageAddress).includes(link.attributes.href),
	);
	assert.match(
		link.attributes["data-stands-on"],
		/\.thread\[\d+\]\.pages\[\d+\]$/,
	);
	assert.ok(link.attributes["data-field-aria"]);
	assert.equal(link.attributes.target, "_blank");
	assert.equal(link.attributes.rel, "noopener");
});

it("each link under an explanation leads to its own recorded AWS page or registered card", () => {
	for (const { questions } of Object.values(pool.parts)) {
		for (const question of questions) {
			for (const [index, choice] of question.choices.entries()) {
				for (const explanation of ["statement", "difference"]) {
					if (!choice[explanation]?.text) continue;
					const html = answerLinks({
						question,
						index,
						explanation,
						services: SERVICES,
						word: say,
						render: renderSourceLinks,
						escape: formatHtmlText,
					});
					const links = byClass(parse(html), "source-link");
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
					const position = question.thread.findIndex(
						(line) => line.pointer === choice[explanation].pointer,
					);
					const { pages } = question.thread[position];
					if (page) {
						const prefix = question.field + ".thread[" + position + "].pages[";
						const provenance = page["data-stands-on"];
						assert.ok(
							provenance.startsWith(prefix) && provenance.endsWith("]"),
							choice.id,
						);
						const recorded = pages[Number(provenance.slice(prefix.length, -1))];
						assert.ok(recorded, choice.id);
						assert.equal(
							page.href,
							resolveSourcePageAddress(recorded),
							choice.id,
						);
						assert.ok(!page.href.includes("#"), choice.id);
						const field =
							explanation === "difference" ? "difference.text" : "text";
						assert.equal(
							page["data-field-aria"],
							question.field + ".choices[" + index + "]." + field,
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
			}
		}
	}
	assert.ok(byClass(tree, "source-link").length);
});

it("the report names the right answer and the summit links back to the list", () => {
	const end = byId("end");
	assert.equal(byClass(end, "other-quizzes").length, 1);
	assert.ok(
		byClass(end, "other-quizzes").every((node) =>
			node.attributes.class.split(" ").includes("action-button"),
		),
	);
	const missed = byClass(end, "missed")[0];
	assert.deepEqual(byClass(missed, "mi-answer"), []);
	assert.ok(
		byClass(missed, "mi-correct").every((node) =>
			Boolean(readTextContent(node).trim()),
		),
	);
	assert.ok(byClass(missed, "mi-correct").length > 0);
});

it("two facts about the same service keep distinguishable AWS link names when they stand on the same page", () => {
	const record = pool.parts.compute.questions.find(
		(question) => question.id === "aws-batch/purpose-3#component-to-job",
	);
	const aws = (question) =>
		[0, 1].map((index) => {
			const html = answerLinks({
				question,
				index,
				services: SERVICES,
				word: say,
				render: renderSourceLinks,
				escape: formatHtmlText,
			});
			return byClass(parse(html), "source-link")[1].attributes;
		});
	const [queue, compute] = aws(record);
	assert.match(queue["aria-label"], /Job queue/);
	assert.match(compute["aria-label"], /Managed compute environments/);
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

it("RR.06 R054 a missing evidence pointer fails and a recorded pointer without pages keeps only its card", () => {
	const question = structuredClone(
		pool.parts.storage.questions.find(
			(record) => record.id === "amazon-efs-shared-nfs-service",
		),
	);
	const right = question.choices.findIndex((choice) => choice.is_right);
	const source = () =>
		answerLinks({
			question,
			index: right,
			services: SERVICES,
			word: say,
			render: renderSourceLinks,
			escape: formatHtmlText,
		});
	const position = question.thread.findIndex(
		(line) => line.pointer === question.choices[right].statement.pointer,
	);
	const pointer = question.choices[right].statement.pointer;
	question.thread[position].pages = [];
	const [card, page] = byClass(parse(source()), "source-link");
	assert.ok(card);
	assert.equal(page, undefined);
	question.thread.splice(position, 1);
	assert.throws(
		source,
		new RegExp(pointer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
	);
});

it("the longest stem and choice fixtures cover each answer count", () => {
	const playable = pool.rows
		.filter((id) => id !== "all")
		.flatMap((id) => pool.parts[id].questions);
	const right = (question) =>
		question.choices.filter((choice) => choice.is_right).length;
	const stem = (question) =>
		[question.situation, question.ask].filter(Boolean).join(" ").length;
	const choice = (question) =>
		Math.max(...question.choices.map((option) => option.text.length));
	for (const [state, count, measure] of [
		["longest-single-stem", 1, stem],
		["longstem", 2, stem],
		["longest-single", 1, choice],
		["longest-pair", 2, choice],
	]) {
		const eligible = playable.filter((question) => right(question) === count);
		const example = eligible.find(
			(question) => question.id === reviewCases[state].id,
		);
		assert.ok(example, state);
		assert.equal(
			measure(example),
			Math.max(...eligible.map(measure)),
			example.id,
		);
	}
});

it("a choice and an identical explanation share one line and retain their available evidence", () => {
	const questions = pool.parts["developer-tools"].questions;
	const question = questions.find((record) =>
		record.choices.some((choice) => choice.text === choice.statement?.text),
	);
	assert.ok(question);
	const index = question.choices.findIndex(
		(choice) => choice.text === choice.statement?.text,
	);
	const choice = question.choices[index];
	const markup = questionView({
		renderFace: renderChoiceFace,
		question,
		order: [choice.id],
		say,
		escape: formatHtmlText,
		services: SERVICES,
		staticReading: true,
		render: renderSourceLinks,
	}).choices;
	const view = parse(markup);
	assert.equal(byClass(view, "choice-say").length, 0);
	assert.equal(byClass(view, "choice-explanation").length, 1);
	assert.equal(choice.is_right, false);
	assert.deepEqual(byClass(view, "source-link").map(readTextContent), [
		"AWS page",
	]);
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
	const view = reportView({
		result,
		questions: [question],
		services: SERVICES,
		say,
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	const tree = parse(view.missed);
	const [correct] = byClass(tree, "mi-correct");
	for (const [index, row] of correct.children.entries()) {
		assert.match(readTextContent(row), new RegExp("^" + right[index].text));
		assert.equal(readTextContent(tree).split(right[index].text).length, 2);
		assert.equal(byClass(row, "source-link").length, 2);
	}
});
