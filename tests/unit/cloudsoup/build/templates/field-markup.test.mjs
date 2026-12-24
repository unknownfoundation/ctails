import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderConditionField,
	renderFieldDay,
	readFieldWords,
} from "../../../../../src/cloudsoup/build/templates/field-markup.mjs";
import { readPageLocales } from "../../../../../src/cloudsoup/build/content/locales.mjs";

readPageLocales();
readFieldWords();

const DATA_FIELD_MADE_FACTS_PATTERN =
	/<p data-field="made#facts\[0\]\.condition" class="condition fig-cond">per request<\/p>/;

it("marks a condition as the condition field beside the supplied value", () => {
	assert.equal(
		renderConditionField({ ref: "card.figures[0].text" }, "for reads"),
		'<span data-field="card.figures[0].condition">for reads</span>',
	);
});

it("keeps a formatted day and its original field in the same time element", () => {
	assert.equal(
		renderFieldDay({ day: "2026-03-04", ref: "card.checked" }),
		'<time datetime="2026-03-04" data-field="card.checked">4 Mar 2026</time>',
	);
});

it("draws a supplied figure condition as field text carrying its own source", () => {
	const condition = renderConditionField(
		{ text: "5 GB", ref: "made#facts[0].text" },
		"per request",
		{
			tag: "p",
			attrs: ' class="condition fig-cond"',
		},
	);
	assert.match(condition, DATA_FIELD_MADE_FACTS_PATTERN);
});
