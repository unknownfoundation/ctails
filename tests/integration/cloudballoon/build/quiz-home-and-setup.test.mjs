// The built Balloon home, its setup times and the result and missed rows of a finished quiz.
import { it } from "node:test";
import assert from "node:assert/strict";

import { join } from "node:path";

import {
	parseHtml,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";
import { builtDocument } from "../../../fixtures/shared/built-document.mjs";
import { openArea } from "../../../support/cloudballoon/startup-page.mjs";
import { resolveSourcePath } from "../../../../scripts/shared/testing/roots.mjs";

import {
	registerRenderPagesFixture,
	app,
	scratch,
	read,
	built,
	build,
	plant,
	openBuiltQuiz,
} from "../../../fixtures/cloudballoon/render-pages-fixture.mjs";

const QUIET_BUTTON_PATTERN = /quiet-button/;
const QUESTIONS_PATTERN = /\b\d+\s+questions?\b/i;
const QUESTIONS_EXPRESSION = /^\d+ questions$/;
const QUESTIONS_TEXT_PATTERN = /^\d+ questions?$/;
const QZ_LEFT_QUESTION_ALL_LEFT_PATTERN =
	/qz-left|question\.(?:left|allLeft|fullCount)\b/;
const ADD_EVENT_LISTENER_PATTERN = /addEventListener/;
const QUESTION_PATTERN = /Question 1 of 20/;
const CHOICE_NOTE_PATTERN = /\.choice-note\b/;

registerRenderPagesFixture();

it("the home lists quiz names and starts play from its area rows", async () => {
	const page = openBuiltQuiz("");
	await page.ready;
	const panel = page.select("#home .panel");
	assert.deepEqual(
		panel.children.map((child) => child.className),
		["masthead-block masthead-large", "quizzes"],
	);
	const rows = page.document.querySelectorAll("#home .quiz-row");
	const nameOf = (row) => row.querySelector(".quiz-name").textContent.trim();
	assert.ok(
		rows.some(
			(row) => row.dataset.area === "all" && nameOf(row) === "All areas",
		),
	);
	assert.ok(
		rows.some((row) => row.dataset.area === "cost" && nameOf(row) === "Cost"),
	);
	for (const row of rows) {
		const face = row.firstElementChild;
		assert.deepEqual(
			face.children.map((child) => child.className),
			["quiz-icons", "quiz-text"],
		);
		assert.equal(face.firstElementChild.getAttribute("aria-hidden"), "true");
		assert.equal(nameOf(row), row.dataset.name, row.dataset.area);
		assert.match(
			row.querySelector(".quiz-count").textContent.trim(),
			QUESTIONS_TEXT_PATTERN,
			row.dataset.area,
		);
	}
	assert.doesNotMatch(built("balloon.js"), QZ_LEFT_QUESTION_ALL_LEFT_PATTERN);
	await openArea(page, "storage");
	await page.start.click();
	assert.match(
		page.select(".question.is-current .counter").textContent,
		QUESTION_PATTERN,
	);
});

it("a topic without service artwork draws its letter tile", (t) => {
	plant(t, "data/cloudballoon/catalogue.json", (catalogue) => {
		catalogue.quizzes.find((quiz) => quiz.id === "cost").icons = [];
	});
	const run = build();
	assert.equal(run.status, 0, run.stderr);
	const page = builtDocument(
		read(join(scratch, "dist/cloudballoon", "index.html")),
	);
	const tile = page.querySelector(
		"#home .quiz-row[data-area=cost] .service-icon.letter-tile",
	);
	assert.ok(tile, "Cost has a frame for its fallback artwork");
	assert.deepEqual(
		tile.children.map((child) => child.localName),
		["svg"],
	);
	assert.equal(tile.querySelector("svg text").textContent, "C");
});

it("the Balloon page selection rule has no retired choice note", () => {
	const css = read(resolveSourcePath(join(app, "styles/page.css")));
	assert.doesNotMatch(css, CHOICE_NOTE_PATTERN);
});

it("setup selects two minutes by default and honours the other offered times", async () => {
	for (const [time, selected] of [
		["", "120"],
		["&time=30", "120"],
		["&time=60", "60"],
		["&time=180", "180"],
	]) {
		const page = openBuiltQuiz(`?state=setup${time}`);
		await page.ready;
		const times = page.document.querySelectorAll("input[name=time]");
		assert.deepEqual(
			times.map((input) => input.value),
			["60", "120", "180"],
		);
		assert.deepEqual(
			page.set
				.querySelectorAll(".time-choices .length-choice")
				.map((label) => label.textContent.trim()),
			["1 min", "2 min", "3 min"],
		);
		assert.equal(page.select("input[name=time]:checked").value, selected);
	}
});

it("the result ends in an action row, in either form, after the result content", async () => {
	const page = openBuiltQuiz("?state=end");
	await page.ready;
	const names = (row) =>
		row
			.querySelectorAll(".action-button")
			.map((button) => button.textContent.trim());
	const [ordinary] = page.document.querySelectorAll(
		".end-ordinary .question-actions",
	);
	assert.ok(ordinary, "the ordinary result holds the action row");
	assert.deepEqual(
		names(ordinary),
		["Retry missed", "Start new"],
		"the quiet actions first, the main action last",
	);
	assert.equal(
		ordinary.parentElement.children.at(-1),
		ordinary,
		"the row is the last thing of its form",
	);
	assert.match(
		ordinary.querySelector(".retry").className,
		QUIET_BUTTON_PATTERN,
	);
	assert.ok(ordinary.querySelector(".again").hasAttribute("data-page-main"));
	const [summit] = page.document.querySelectorAll(
		".end-summit .question-actions",
	);
	assert.deepEqual(names(summit), ["Other quizzes", "Start new"]);
	assert.match(
		summit.querySelector(".other-quizzes").className,
		QUIET_BUTTON_PATTERN,
	);
	assert.ok(summit.querySelector(".again").hasAttribute("data-page-main"));
	assert.equal(
		page.document.querySelectorAll(".acts").length,
		0,
		"no second row of the same actions",
	);
	for (const form of page.document.querySelectorAll(
		".end-ordinary, .end-summit",
	)) {
		assert.deepEqual(form.querySelectorAll(".end-groups, .by-svc"), []);
	}
});

it("a quiz below the first offer shows the time choices without a question count", async () => {
	const page = openBuiltQuiz("?state=setup&area=cost");
	await page.ready;
	const counts = new RegExp(QUESTIONS_PATTERN);
	const dialog = [...listMarkupNodes(parseHtml(built("index.html")))].find(
		(node) => node.attributes?.id === "dialog-set",
	);
	assert.ok(dialog);
	const setupWords = [...listMarkupNodes(dialog)]
		.filter((node) => node.type === "text")
		.map((node) => node.text)
		.join(" ");
	assert.doesNotMatch(setupWords, counts);
	assert.match(
		page
			.select("#home .quiz-row[data-area=cost] .quiz-count")
			.textContent.trim(),
		QUESTIONS_EXPRESSION,
	);
	assert.equal(page.set.querySelector("fieldset.setup-length").hidden, true);
	assert.equal(page.set.querySelectorAll("input[name=time]").length, 3);
});

it("missed rows fold independently", async () => {
	const page = openBuiltQuiz("?state=end");
	await page.ready;
	const rows = page.select(".missed").querySelectorAll("details");
	assert.ok(rows.length >= 2, "the result needs at least two misses");
	assert.ok(
		rows.every((row) => !row.hasAttribute("open")),
		"missed rows start folded",
	);
	const groups = rows.map((row) => row.getAttribute("name")).filter(Boolean);
	assert.equal(
		new Set(groups).size,
		groups.length,
		"missed rows do not share a native disclosure group",
	);
});

it("the shipped quiz rejects a missing Start control", async () => {
	const withoutStart = (name) =>
		name === "index.html"
			? built(name).replace('data-do="start"', 'data-do="missing-start"')
			: built(name);
	await assert.rejects(
		openBuiltQuiz("?state=setup", withoutStart).ready,
		new RegExp(ADD_EVENT_LISTENER_PATTERN),
	);
});

it("the shipped reading marks each displayed explanation and both source chips", () => {
	const questions = [...listMarkupNodes(parseHtml(built("index.html")))].filter(
		(node) => node.attributes?.class === "question",
	);
	assert.equal(questions.length, 8);
	for (const question of questions) {
		const nodes = [...listMarkupNodes(question)];
		const facts = nodes.filter((node) => node.attributes?.["data-explanation"]);
		assert.ok(facts.length > 0);
		assert.ok(
			facts.some(
				(fact) =>
					[...listMarkupNodes(fact)].filter(
						(node) => node.attributes?.class === "source-link",
					).length === 2,
			),
			"the right answer carries both chips",
		);
		for (const fact of facts) {
			const links = [...listMarkupNodes(fact)].filter(
				(node) => node.attributes?.class === "source-link",
			);
			assert.ok(links.length <= 2);
			// a source opens with noopener; web search also names no referring page
			assert.ok(
				links.every(
					({ attributes }) =>
						attributes.target === "_blank" &&
						attributes.rel ===
							(Object.hasOwn(attributes, "data-web-search")
								? "noopener noreferrer"
								: "noopener") &&
						attributes["data-stands-on"] &&
						attributes["data-field-aria"],
				),
			);
		}
	}
});
