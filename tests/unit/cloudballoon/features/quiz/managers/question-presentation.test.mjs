// What a question shows before the answer and what its verdict adds: the marks by the number of right answers, the count
// to pick, the reason a choice cannot be pressed once the picks are made, and the value of each choice that is a type.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	listSourceNames,
	resolveSourceUrl,
} from "../../../../../../scripts/shared/testing/roots.mjs";
import { formatWord } from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import {
	buildQuestionFieldReferences,
	resolveDistinctStatementText,
} from "../../../../../../src/cloudballoon/features/quiz/engine/evidence.mjs";
import { buildQuestionView } from "../../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { renderQuestionView } from "../../../../../../src/cloudballoon/features/quiz/views/question-markup.mjs";
import { renderChoiceFace } from "../../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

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

const factLines = ({
	question: asked,
	index,
	formatWord: word,
	escape: escapeText,
}) => {
	const choice = asked.choices[index];
	const { choices } = renderQuestionView({
		question: asked,
		order: [choice.id],
		pickCount: null,
		staticStatements: new Map([
			[
				index,
				resolveDistinctStatementText(choice.text, choice.statement?.text),
			],
		]),
		fieldReferences: buildQuestionFieldReferences(asked),
		formatWord: word,
		escape: escapeText,
		staticReading: true,
		staticLinks: new Map([[index, []]]),
		renderFace: () => "",
		render: () => "",
	});
	return [...choices.matchAll(/<p class="choice-fact"[^>]*>.*?<\/p>/gs)]
		.map(([line]) => line)
		.join("");
};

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

const questionsWithValues = () => {
	return listSourceNames(AREAS)
		.flatMap(
			(file) =>
				JSON.parse(readFileSync(resolveSourceUrl(new URL(file, AREAS)), "utf8"))
					.questions,
		)
		.filter((candidate) =>
			candidate.choices.some((choice) => choice.facts.length),
		);
};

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
				factLines({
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
					factLines({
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
