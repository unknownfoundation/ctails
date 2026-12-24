import assert from "node:assert/strict";
import test from "node:test";
import { readFootHeron } from "../../../../../../src/cloudsunset/features/foot/foot.mjs";
import { readGroupDrawings } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { bindDrawingReplay as bindDrawingReplayWithGroups } from "../../../../../../src/cloudsunset/features/scene/managers/drawing-replay.mjs";
import { bindSceneReplay } from "../../../../../../src/cloudsunset/features/scene/scene.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

const bindDrawingReplay = (tryReplayHeron, browser) =>
	bindDrawingReplayWithGroups(tryReplayHeron, readGroupDrawings, browser);

test("the masthead can replay only after the entrance finishes", (t) => {
	const page = registerFixture(t);
	bindDrawingReplay(() => false, page.browser);
	const logo = page.find(".masthead-logo");
	page.emit(logo, "click");
	assert.equal(logo.classList.contains("is-again"), false);
	page.document.documentElement.classList.add("is-entered");
	page.emit(logo, "click");
	assert.equal(logo.classList.contains("is-again"), true);
	page.emit(page.find(".masthead-sun"), "animationend");
	assert.equal(logo.classList.contains("is-again"), false);
});

test("a point outside the sun does not replay it when the entrance has finished", (t) => {
	const page = registerFixture(t);
	const sun = page.find(".sun-disc");
	sun.getBoundingClientRect = () => ({
		left: 0,
		top: 0,
		width: 20,
		height: 20,
	});
	page.document.documentElement.classList.add("is-entered");
	bindDrawingReplay(() => false, page.browser);
	page.emit(page.find(".sky-stage"), "click", { clientX: 30, clientY: 10 });
	assert.equal(sun.classList.contains("is-again"), false);
	page.emit(page.find(".sky-stage"), "click", { clientX: 10, clientY: 10 });
	assert.equal(sun.classList.contains("is-again"), true);
});

test("an off-center sun edge counts as a hit and clears on animation end", (t) => {
	const page = registerFixture(t);
	const sun = page.find(".sun-disc");
	sun.getBoundingClientRect = () => ({
		left: 30,
		top: 50,
		width: 30,
		height: 20,
	});
	page.document.documentElement.classList.add("is-entered");
	bindDrawingReplay(() => false, page.browser);
	page.emit(page.find(".sky-stage"), "click", { clientX: 45, clientY: 72 });
	assert.equal(sun.classList.contains("is-again"), true);
	page.emit(sun, "animationend");
	assert.equal(sun.classList.contains("is-again"), false);
	page.emit(page.find(".sky-stage"), "click", { clientX: 60, clientY: 60 });
	assert.equal(sun.classList.contains("is-again"), true);
});

test("a visible group drawing can replay from its own press", (t) => {
	const page = registerFixture(t, { observes: true });
	bindDrawingReplay(() => false, page.browser);
	page.emit(page.find(".section-drawing"), "click");
	assert.equal(
		page.find(".section-drawing").classList.contains("is-play"),
		true,
	);
});

test("the forced peck plays when the heron comes into sight", (t) => {
	const page = registerFixture(t, { globals: true, observes: true });
	const heron = page.find(".hero-heron");
	bindSceneReplay(true, { readFootHeron, readGroupDrawings });
	assert.equal(heron.classList.contains("is-peck"), false);
	const observation = page.observers.find(({ targets }) =>
		targets.includes(heron),
	);
	assert.ok(observation);
	observation.receive([{ isIntersecting: true }]);
	assert.equal(heron.classList.contains("is-peck"), true);
});

test("pressing inside the heron's bounds plays its peck", (t) => {
	const page = registerFixture(t, { globals: true });
	const heron = page.find(".hero-heron");
	heron.getBoundingClientRect = () => ({
		left: 0,
		right: 20,
		top: 0,
		bottom: 20,
	});
	bindSceneReplay(false, { readFootHeron, readGroupDrawings });
	const stage = page.find(".sky-stage");
	page.emit(stage, "click", { clientX: 25, clientY: 5 });
	assert.equal(heron.classList.contains("is-peck"), false);
	page.emit(stage, "click", { clientX: 5, clientY: 5 });
	assert.equal(heron.classList.contains("is-peck"), true);
});
