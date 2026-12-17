// The presses of Balloon's scenes find what a choice is: every attribute they select on a choice is one a drawn choice carries.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import { questionView } from "../../../src/cloudballoon/features/quiz/question-view.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { say } from "../../../src/cloudballoon/pages/locales.mjs";
import { question } from "./fixtures.mjs";

const SCENES = new URL(
	"../../browser/cloudballoon/presses/scenes.json",
	import.meta.url,
);
const CHOICE_ATTRIBUTE_SELECTOR = /\.choice\[([\w-]+)/g;
const OPENING_TAG_OF_A_CHOICE = /<button type="button" class="choice[^>]*>/;

function attributesOfADrawnChoice() {
	const asked = question("one");
	const drawn = questionView({
		renderFace: renderChoiceFace,
		question: asked,
		order: asked.choices.map((choice) => choice.id),
		services: {},
		say,
		escape: formatHtmlText,
	});
	return [
		...OPENING_TAG_OF_A_CHOICE.exec(drawn.choices)[0].matchAll(/\s([\w-]+)=/g),
	].map((match) => match[1]);
}

describe("The press scenes of Cloud Balloon", () => {
	it("select a choice only by attributes a drawn choice carries", () => {
		const carried = attributesOfADrawnChoice();
		assert.ok(
			carried.includes("aria-checked") && carried.includes("data-choice"),
			"a drawn choice carries its checked state and its id: " + carried,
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
