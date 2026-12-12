// The two quiz windows and the ordinary report actions come from the built card.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { parse, walk } from "../../../scripts/check/html.mjs";

const dir = new URL("../../../dist/cloudballoon/", import.meta.url);
const html = readFileSync(new URL("index.html", dir), "utf8");
const css = readFileSync(new URL("cloudballoon.css", dir), "utf8");
const has = (node, name) => node.attributes?.class?.split(" ").includes(name);

it("OW.05 the question card uses the same inset above and below", () => {
	const rule = css.match(/\.question \.card\.c-card\s*\{([^}]+)\}/);
	assert.match(rule?.[1] ?? "", /padding-block:\s*var\(--section-gap\)/);
});

it("OW.06 the answer has its reading above the footer, which stays at the foot of the screen", () => {
	const page = [...walk(parse(html))];
	const card = page.find(
		(node) => has(node, "c-card") && has(node.parent, "question"),
	);
	const reading = card.children.find((node) => has(node, "question-reading"));
	assert.ok(
		reading && card.children.filter((node) => node.name).at(-2) === reading,
	);
	assert.ok([...walk(reading)].some((node) => has(node, "choices")));
	assert.ok(
		has(card.children.filter((node) => node.name).at(-1), "question-actions"),
	);
	assert.match(
		css,
		/\.is-current \.question-actions\s*\{[^}]*position:\s*sticky/,
	);
	assert.doesNotMatch(css, /\.question-reading\s*\{[^}]*overflow/);
});

it("OW.07 the ordinary report puts quiet Retry left of main Start new", () => {
	const pane = [...walk(parse(html))].find((node) => has(node, "end-ordinary"));
	const row = [...walk(pane)].find((node) => has(node, "dialog-sheet-actions"));
	const buttons = row.children.filter((node) => node.name === "button");
	assert.deepEqual(
		buttons.map((button) => [
			has(button, "retry"),
			has(button, "btn-quiet"),
			Object.hasOwn(button.attributes, "data-page-main"),
		]),
		[
			[true, true, false],
			[false, false, true],
		],
	);
});

it("G9 the verdict reads through its source chips without an inner clipping box", () => {
	const page = [...walk(parse(html))];
	assert.ok(page.find((node) => has(node, "question-reading")));
	assert.doesNotMatch(css, /\.question-reading\s*\{[^}]*overflow/);
	assert.doesNotMatch(css, /\.has-verdict[^{}]*\{[^}]*max-block-size/);
});
