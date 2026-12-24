import assert from "node:assert/strict";
import test from "node:test";
import { bindHeronVisibility } from "../../../../../../src/cloudsunset/features/scene/managers/heron-visibility.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("an addressed peck waits for visibility when an observer exists", (t) => {
	const page = registerFixture(t, { observes: true });
	bindHeronVisibility(true, page.browser);
	const bird = page.find(".hero-heron");
	assert.equal(bird.classList.contains("is-peck"), false);
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	assert.equal(bird.classList.contains("is-peck"), true);
	page.observers[0].receive([{ target: bird, isIntersecting: false }]);
	assert.equal(bird.classList.contains("is-peck"), false);
});

test("the natural timer pecks only while the scene is awake", (t) => {
	const page = registerFixture(t);
	bindHeronVisibility(false, page.browser);
	const bird = page.find(".hero-heron");
	const [timer] = page.timers;
	assert.equal(timer.delay, 10_000);
	page.document.documentElement.setAttribute("data-dark", "");
	timer.callback();
	assert.equal(bird.classList.contains("is-peck"), false);
});

test("reaching the end of the peck clears its class without treating other animations as a peck", (t) => {
	const page = registerFixture(t);
	bindHeronVisibility(true, page.browser);
	const bird = page.find(".hero-heron");
	page.emit(bird, "animationend", { animationName: "fly-up" });
	assert.equal(bird.classList.contains("is-peck"), true);
	page.emit(bird, "animationend", { animationName: "peck-tilt" });
	assert.equal(bird.classList.contains("is-peck"), false);
});
