import assert from "node:assert/strict";
import { it } from "node:test";
import { renderChoiceFace } from "../../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import {
	listElements,
	readTextContent,
	listMarkupNodes,
} from "../../../../../support/shared/read-family-markup.mjs";

it("keeps the answer text and hides both verdict signs from assistive reading", () => {
	const html = renderChoiceFace({ text: "Answer text" });
	const faces = listElements(html, "span").filter(
		(node) => node.attributes.class === "choice-face",
	);
	assert.deepEqual(faces.map(readTextContent), ["Answer text"]);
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
