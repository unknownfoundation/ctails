import { NIGHT_MARK_SHARE } from "../../../../../../src/cloudsunset/features/scene/config/scene-motion.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { showSceneDay } from "../../../../../../src/cloudsunset/features/scene/scene.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("the public scene entry draws the supplied day at the same precision", (t) => {
	const page = registerFixture(t, { globals: true });
	showSceneDay(1, 4, 0.5);
	assert.deepEqual(
		[...page.properties],
		[
			["--share", "0.2500"],
			["--rise-fraction", "0.5000"],
			["--night", "0.500"],
		],
	);
	assert.equal(page.document.documentElement.hasAttribute("data-night"), true);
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

test("the scene retains its half-night threshold", () => {
	assert.equal(NIGHT_MARK_SHARE, 0.5);
});
