// The presses of Balloon's scenes find what a choice is: every attribute they select on a choice is one a drawn choice carries.
import {
	questionPool as pool,
	reviewCasesByState as reviewCases,
} from "../../../../../src/cloudballoon/build/content/read-catalogue.mjs";
import { selectReviewCases } from "../../../../../src/cloudballoon/build/review-states/review-cases.mjs";
import { areaFiles } from "../../../../../src/cloudballoon/build/content/read-quiz-data.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderChoiceFace } from "../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { buildQuestionView } from "../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { formatWord } from "../../../../../src/cloudballoon/build/content/locales.mjs";
import { question } from "../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

const SCENES = new URL(
	"../../../../browser/cloudballoon/journeys/journeys.json",
	import.meta.url,
);

const CHOICE_ATTRIBUTE_SELECTOR = /\.choice\[([\w-]+)/g;

const OPENING_TAG_OF_A_CHOICE = /<button type="button" class="choice[^>]*>/;

const attributesOfADrawnChoice = () => {
	const asked = question("one");
	const drawn = buildQuestionView({
		renderFace: renderChoiceFace,
		question: asked,
		order: asked.choices.map((choice) => choice.id),
		services: {},
		formatWord,
		escape: formatHtmlText,
	});
	return [
		...OPENING_TAG_OF_A_CHOICE.exec(drawn.choices)[0].matchAll(/\s([\w-]+)=/g),
	].map((match) => match[1]);
};

describe("The press scenes of Cloud Balloon", () => {
	it("select a choice only by attributes a drawn choice carries", () => {
		const carried = attributesOfADrawnChoice();
		assert.ok(
			carried.includes("aria-checked") && carried.includes("data-choice"),
			`a drawn choice carries its checked state and its id: ${carried}`,
		);
		const selected = JSON.parse(readFileSync(SCENES, "utf8"))
			.flatMap((scene) => scene.steps)
			.flatMap((step) =>
				[
					...(step.press ?? step.expect ?? "").matchAll(
						CHOICE_ATTRIBUTE_SELECTOR,
					),
				].map((match) => match[1]),
			);
		assert.ok(selected.length > 0, "no scene selects a choice by an attribute");
		assert.deepEqual(
			selected.filter((attribute) => !carried.includes(attribute)),
			[],
		);
	});
});

it("the longest stem and choice fixtures cover each answer count", () => {
	const playable = pool.rows
		.filter((id) => id !== "all")
		.flatMap((id) => pool.parts[id].questions);
	const right = (currentQuestion) =>
		currentQuestion.choices.filter((selectedChoice) => selectedChoice.is_right)
			.length;
	const stem = (currentQuestion) =>
		[currentQuestion.situation, currentQuestion.ask].filter(Boolean).join(" ")
			.length;
	const choice = (currentQuestion) =>
		Math.max(...currentQuestion.choices.map((option) => option.text.length));
	for (const [state, count, measure] of [
		["longest-question", 1, stem],
		["longest-two-answer-question", 2, stem],
		["longest-answer", 1, choice],
		["longest-two-answers", 2, choice],
	]) {
		const eligible = playable.filter(
			(currentQuestion) => right(currentQuestion) === count,
		);
		const example = eligible.find(
			(currentQuestion) => currentQuestion.id === reviewCases[state].id,
		);
		assert.ok(example, state);
		assert.equal(
			measure(example),
			Math.max(...eligible.map(measure)),
			example.id,
		);
	}
});

it("the reading sample includes the first pair even when another question already represents its kind", () => {
	const one = question("first", { kind: "which" });
	const sameKind = question("another", { kind: "which" });
	const differentKind = question("different", { kind: "which-not" });
	const pair = question("pair", { kind: "which" });
	pair.choices[0].is_right = true;
	const rows = pool.rows.filter((row) => row !== "all");

	const result = selectReviewCases({
		areaFiles,
		offeredAreas: rows,
		parts: pool.parts,
		homePool: [one, sameKind, differentKind, pair],
		length: 3,
	});

	assert.deepEqual(
		result.reviewQuestions.map(({ id }) => id),
		["first", "different", "pair"],
	);
	assert.equal(result.reviewCases["two-answers"].id, "pair");
});
