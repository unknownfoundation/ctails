// What a question shows before the answer and what its verdict adds: the marks by the number of right answers, the count
// to pick, the reason a choice cannot be pressed once the picks are made, and the value of each choice that is a type.
import {
	listSourceNames,
	resolveSourceUrl,
} from "../../../scripts/shared/testing/roots.mjs";
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
	factLines,
	questionView,
} from "../../../src/cloudballoon/features/quiz/question-view.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { say } from "../../../src/cloudballoon/pages/locales.mjs";
import { question } from "./fixtures.mjs";

const AREAS = new URL("../../../data/cloudballoon/areas/", import.meta.url);
const PICK_TWO_LABEL = "Pick 2";
const PICKS_MADE_REASON = "Put a pick back to choose this";
const ATTRIBUTE_LABEL = "Designed for";
const FAST_VALUE = "workloads where speed matters";
const BURST_VALUE = "migrate, back up, or burst";
const view = (changed) =>
	questionView({
		renderFace: renderChoiceFace,
		question: changed,
		order: changed.choices.map((choice) => choice.id),
		services: {},
		say,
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
			text: "Type " + id,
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
				factLines({ question: asked, index, say, escape: formatHtmlText }),
			),
		);
		assert.deepEqual(lines, [
			ATTRIBUTE_LABEL + ": " + FAST_VALUE,
			ATTRIBUTE_LABEL + ": " + BURST_VALUE,
			ATTRIBUTE_LABEL + ": a value of the third",
		]);
	});

	it("shows the choices of every question of the data that carries values as their names alone, and each gives its values after the answer", () => {
		const questions = questionsWithValues();
		assert.ok(questions.length > 0, "no question of the data carries values");
		for (const carrying of questions) {
			const drawn = view(carrying).choices;
			assert.ok(
				!drawn.includes('class="choice-fact"'),
				carrying.id + ": a value stands before the answer",
			);
			carrying.choices.forEach((choice, index) => {
				for (const fact of choice.facts)
					assert.ok(
						!drawn.includes(formatHtmlText(fact.label)),
						carrying.id + ": the name of an attribute stands before the answer",
					);
				const lines = textOf(
					factLines({
						question: carrying,
						index,
						say,
						escape: formatHtmlText,
					}).replace(/<\/p>/g, "\n"),
				).trim();
				assert.equal(
					lines,
					choice.facts
						.map(
							(fact) =>
								formatHtmlText(fact.label) + ": " + formatHtmlText(fact.text),
						)
						.join("\n"),
					carrying.id + " " + choice.id,
				);
			});
		}
	});
});
