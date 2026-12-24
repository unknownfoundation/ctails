import assert from "node:assert/strict";
import test from "node:test";
import { bindEntrance } from "../../../../../../src/cloudsunset/features/scene/managers/entrance.mjs";
import { bindSceneEntrance } from "../../../../../../src/cloudsunset/features/scene/scene.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("an animated entrance reports completion after marking the scene entered", () => {
	const calls = [];
	let animationEnd;
	bindEntrance(
		{
			animated: true,
			onAnimationEnd: (callback) => {
				animationEnd = callback;
			},
			enter: () => calls.push("entered"),
		},
		() => calls.push("walk"),
	);
	assert.deepEqual(calls, []);
	animationEnd();
	assert.deepEqual(calls, ["entered", "walk"]);
});

test("the quiet entrance reports completion synchronously", () => {
	const calls = [];
	bindEntrance(
		{
			animated: false,
			onAnimationEnd: () => assert.fail("listened for motion"),
			enter: () => calls.push("entered"),
		},
		() => calls.push("walk"),
	);
	assert.deepEqual(calls, ["entered", "walk"]);
});

test("the public entry attaches the animated entrance and reports its completion", (t) => {
	const page = registerFixture(t, { globals: true, animate: true });
	const phases = [];
	bindSceneEntrance(() =>
		phases.push(page.document.documentElement.classList.contains("is-entered")),
	);
	assert.deepEqual(phases, []);
	page.emit(page.find(".sun-disc"), "animationend");
	assert.deepEqual(phases, [true]);
});

test("the public entry enters immediately under reduced motion, even with animation rules present", (t) => {
	const page = registerFixture(t, {
		globals: true,
		animate: true,
		reducedMotion: true,
	});
	const phases = [];
	bindSceneEntrance(() =>
		phases.push(page.document.documentElement.classList.contains("is-entered")),
	);
	assert.deepEqual(phases, [true]);
	page.emit(page.find(".sun-disc"), "animationend");
	assert.deepEqual(phases, [true]);
});
