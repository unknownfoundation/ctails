import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { readDeclarations } from "../../../scripts/shared/delivery/css-declarations.mjs";

const declarations = readDeclarations(
	readFileSync(
		new URL("../../../dist/cloudsoup/cloudsoup.css", import.meta.url),
		"utf8",
	),
);

const values = (property, subject) =>
	declarations
		.filter((rule) => rule.property === property && subject(rule.selector))
		.map((rule) => rule.value);

const pressSkin = (selector) =>
	selector.includes("data-product=cloudsoup") &&
	selector.endsWith(":is(.action-button,.press-control)");

it("retirement parts have a single-track row option and retain their wide tracks", () => {
	assert.ok(
		values(
			"grid-template-columns",
			(selector) => selector === ".retire-parts",
		).includes("minmax(0,1fr)"),
	);
	assert.ok(
		values(
			"grid-template-columns",
			(selector) => selector === ".retire-parts",
		).includes("max-content max-content minmax(0,1fr) max-content"),
	);
});

it("text press controls receive the compact 8 by 16 family inset", () => {
	assert.ok(
		values("--button-padding", pressSkin).includes(
			"var(--button-compact-padding)",
		),
	);
	assert.deepEqual(
		values(
			"--press-padding",
			(selector) => selector === ".close.press-control",
		),
		[],
	);
	assert.deepEqual(
		values(
			"--press-padding",
			(selector) => selector === ".icon-button.press-control",
		),
		["0"],
	);
});

it("the family press face supplies the wrapping leading", () => {
	assert.deepEqual(
		values(
			"line-height",
			(selector) =>
				selector.includes(".press-control>.press-face") &&
				!selector.includes(":hover"),
		),
		["var(--line-height-wrap)"],
	);
});

it("a search link uses the inset quiet chip outline without a raised block", () => {
	const shadows = values("box-shadow", (selector) =>
		selector.includes(".web-search-mark"),
	);
	assert.ok(
		shadows.includes("inset 0 0 0 var(--surface-hair) var(--local-edge)"),
	);
	assert.ok(shadows.every((shadow) => shadow.startsWith("inset")));
});

it("the button skin reaches a notice placed directly under the page root", () => {
	assert.deepEqual(
		values(
			"--button-face",
			(selector) => pressSkin(selector) && !selector.includes(":where"),
		),
		["var(--paper)"],
	);
});
