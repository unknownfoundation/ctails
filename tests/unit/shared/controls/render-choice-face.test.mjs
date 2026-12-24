import assert from "node:assert/strict";
import { it } from "node:test";
import { renderChoiceFace } from "../../../../src/shared/controls/render-choice-face.mjs";
import {
	listElements,
	readTextContent,
	listMarkupNodes,
} from "../../../support/shared/read-family-markup.mjs";

it("a choice keeps only its own icon or note and hides both verdict signs from assistive reading", () => {
	const html =
		renderChoiceFace({
			text: "With note",
			note: '<small class="note">First pick</small>',
		}) +
		renderChoiceFace({
			text: "With icon",
			icon: '<img src="choice.svg" alt="">',
		});
	const faces = listElements(html, "span").filter(
		(node) => node.attributes.class === "choice-face",
	);
	assert.deepEqual(faces.map(readTextContent), [
		"With noteFirst pick",
		"With icon",
	]);
	assert.deepEqual(
		faces.map(
			(face) =>
				[...listMarkupNodes(face)].filter((node) => node.name === "img").length,
		),
		[0, 1],
	);
	assert.deepEqual(
		faces.map(
			(face) =>
				[...listMarkupNodes(face)].filter((node) => node.name === "small")
					.length,
		),
		[1, 0],
	);
	for (const face of faces) {
		const mark = face.children.find(
			(node) => node.attributes?.class === "choice-mark",
		);
		assert.equal(mark.attributes["aria-hidden"], "true");
		assert.deepEqual(
			[...listMarkupNodes(mark)]
				.filter((node) => node.name === "use")
				.map((node) => node.attributes.href),
			["#choice-right", "#choice-wrong"],
		);
	}
});
