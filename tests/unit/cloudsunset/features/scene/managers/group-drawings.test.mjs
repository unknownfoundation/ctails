import { IN_VIEW_SHARE } from "../../../../../../src/cloudsunset/features/scene/config/scene-motion.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readGroupDrawings } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { bindGroupDrawings } from "../../../../../../src/cloudsunset/features/scene/managers/group-drawings.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a group plays at its threshold and resets only once fully out of sight", (t) => {
	const page = registerFixture(t, { observes: true });
	bindGroupDrawings(readGroupDrawings, page.browser);
	const [observer] = page.observers;
	const drawing = page.find(".section-drawing");
	assert.equal(drawing.classList.contains("is-armed"), true);
	observer.receive([
		{ target: drawing, intersectionRatio: 0.59, isIntersecting: true },
	]);
	assert.equal(drawing.classList.contains("is-play"), false);
	observer.receive([
		{ target: drawing, intersectionRatio: 0.6, isIntersecting: true },
	]);
	assert.equal(drawing.classList.contains("is-play"), true);
	observer.receive([
		{ target: drawing, intersectionRatio: 0, isIntersecting: false },
	]);
	assert.equal(drawing.classList.contains("is-play"), false);
});

test("a browser with no observer leaves group drawings in their initial state", (t) => {
	const page = registerFixture(t);
	bindGroupDrawings(readGroupDrawings, page.browser);
	assert.equal(
		page.find(".section-drawing").classList.contains("is-armed"),
		false,
	);
});

test("the observer reports a full exit as well as the playing threshold", (t) => {
	const page = registerFixture(t, { observes: true });
	bindGroupDrawings(readGroupDrawings, page.browser);
	assert.deepEqual(page.observers[0].options.threshold, [0, 0.6]);
});

test("a group retains its visible share threshold", () => {
	assert.equal(IN_VIEW_SHARE, 0.6);
});
