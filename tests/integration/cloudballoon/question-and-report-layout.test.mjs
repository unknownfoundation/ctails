// The two quiz windows and the ordinary report actions come from the built card.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const QUESTION_READING_OVERFLOW_PATTERN =
	/\.question-reading\s*\{[^}]*overflow/;

const VERDICT_MAX_BLOCK_SIZE_PATTERN =
	/\.has-verdict[^{}]*\{[^}]*max-block-size/;

const PADDING_BLOCK_VAR_SECTION_PATTERN =
	/padding-block:\s*var\(--section-gap\)/;

const QUESTION_CARD_SURFACE_PATTERN =
	/\.question \.card\.card-surface\s*\{([^}]+)\}/;

const CURRENT_QUESTION_ACTIONS_POSITION_PATTERN =
	/\.is-current \.question-actions\s*\{[^}]*position:\s*sticky/;

const dir = new URL("../../../dist/cloudballoon/", import.meta.url);

const html = readFileSync(new URL("index.html", dir), "utf8");

const css = readFileSync(new URL("cloudballoon.css", dir), "utf8");

const has = (node, name) => node.attributes?.class?.split(" ").includes(name);

it("the question card uses the same inset above and below", () => {
	const rule = css.match(QUESTION_CARD_SURFACE_PATTERN);
	assert.match(rule?.[1] ?? "", PADDING_BLOCK_VAR_SECTION_PATTERN);
});

it("the answer has its reading above the footer, which stays at the foot of the screen", () => {
	const page = [...listMarkupNodes(parseHtml(html))];
	const card = page.find(
		(node) => has(node, "card-surface") && has(node.parent, "question"),
	);
	const reading = card.children.find((node) => has(node, "question-reading"));
	assert.ok(
		reading && card.children.filter((node) => node.name).at(-2) === reading,
	);
	assert.ok([...listMarkupNodes(reading)].some((node) => has(node, "choices")));
	assert.ok(
		has(card.children.filter((node) => node.name).at(-1), "question-actions"),
	);
	assert.match(css, CURRENT_QUESTION_ACTIONS_POSITION_PATTERN);
	assert.doesNotMatch(css, QUESTION_READING_OVERFLOW_PATTERN);
});

it("the ordinary report puts quiet Retry left of main Start new", () => {
	const pane = [...listMarkupNodes(parseHtml(html))].find((node) =>
		has(node, "end-ordinary"),
	);
	const row = [...listMarkupNodes(pane)].find((node) =>
		has(node, "dialog-sheet-actions"),
	);
	const buttons = row.children.filter((node) => node.name === "button");
	assert.deepEqual(
		buttons.map((button) => [
			has(button, "retry"),
			has(button, "quiet-button"),
			Object.hasOwn(button.attributes, "data-page-main"),
		]),
		[
			[true, true, false],
			[false, false, true],
		],
	);
});

it("the verdict reads through its source chips without an inner clipping box", () => {
	const page = [...listMarkupNodes(parseHtml(html))];
	assert.ok(page.find((node) => has(node, "question-reading")));
	assert.doesNotMatch(css, QUESTION_READING_OVERFLOW_PATTERN);
	assert.doesNotMatch(css, VERDICT_MAX_BLOCK_SIZE_PATTERN);
});
