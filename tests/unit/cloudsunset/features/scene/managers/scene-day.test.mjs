import assert from "node:assert/strict";
import test from "node:test";
import { showSceneDay } from "../../../../../../src/cloudsunset/features/scene/scene.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the public scene entry draws the supplied day at the same precision", (t) => {
	const page = registerFixture(t, { globals: true });
	showSceneDay(1, 4, 0.5);
	assert.deepEqual(
		[...page.properties],
		[
			["--rise-fraction", "0.5000"],
			["--night", "0.500"],
		],
	);
});

test("only an empty horizon makes the page dark", (t) => {
	const page = registerFixture(t, { globals: true });
	const root = page.document.documentElement;
	showSceneDay(0, 4, 0.5);
	assert.equal(root.hasAttribute("data-dark"), true);
	showSceneDay(1, 4, 0.5);
	assert.equal(root.hasAttribute("data-dark"), false);
});

test("the page stops wearing night above the half-night threshold", (t) => {
	const page = registerFixture(t, { globals: true });
	showSceneDay(2, 4, 0.5);
	assert.equal(page.document.documentElement.hasAttribute("data-night"), false);
});

test("the night mark appears at one half of the sky transition, including its boundary", (t) => {
	const page = registerFixture(t, { globals: true });
	for (const [ahead, night, marked] of [
		[14, "0.533", true],
		[15, "0.500", true],
		[16, "0.467", false],
		[30, "0.000", false],
		[29, "0.033", false],
		[31, "0.000", false],
	]) {
		showSceneDay(ahead, 100, 0.3);
		assert.equal(page.properties.get("--night"), night);
		assert.equal(
			page.document.documentElement.hasAttribute("data-night"),
			marked,
		);
	}
});
