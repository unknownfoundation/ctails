import assert from "node:assert/strict";
import test from "node:test";
import { renderSkyScene } from "../../../../../../src/cloudsunset/features/scene/views/sky.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("the scene draws the supplied cloud and heron art in their order", () => {
	const doc = builtDocument(
		renderSkyScene((name) => `<svg id="${name}"></svg>`),
	);
	assert.deepEqual(
		doc.querySelectorAll("svg").map(({ id }) => id),
		["cloud", "heron"],
	);
	assert.equal(
		doc.querySelector(".sky-stage").getAttribute("aria-hidden"),
		"true",
	);
	assert.equal(doc.querySelectorAll(".sun-disc").length, 1);
});
