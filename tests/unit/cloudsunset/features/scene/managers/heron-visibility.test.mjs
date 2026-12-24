import assert from "node:assert/strict";
import test from "node:test";
import { bindHeronVisibility } from "../../../../../../src/cloudsunset/features/scene/managers/heron-visibility.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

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
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	page.emit(bird, "animationend", { animationName: "fly-up" });
	assert.equal(bird.classList.contains("is-peck"), true);
	page.emit(bird, "animationend", { animationName: "peck-tilt" });
	assert.equal(bird.classList.contains("is-peck"), false);
});

test("a natural peck that comes due out of sight plays once the heron is seen", (t) => {
	const page = registerFixture(t, { observes: true });
	bindHeronVisibility(false, page.browser);
	const bird = page.find(".hero-heron");
	const [timer] = page.timers;
	timer.callback();
	assert.equal(bird.classList.contains("is-peck"), false);
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	assert.equal(bird.classList.contains("is-peck"), true);
});

test("a natural peck that comes due during a pressed one plays when that one ends", (t) => {
	const page = registerFixture(t);
	bindHeronVisibility(false, page.browser);
	const bird = page.find(".hero-heron");
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	const [timer] = page.timers;
	bird.classList.add("is-peck");
	timer.callback();
	page.emit(bird, "animationend", { animationName: "fly-up" });
	assert.equal(bird.classList.contains("is-peck"), true);
	bird.classList.remove("is-peck");
	page.emit(bird, "animationend", { animationName: "peck-tilt" });
	assert.equal(bird.classList.contains("is-peck"), true);
});

const bindNaturalPeck = (t) => {
	const page = registerFixture(t, { observes: true });
	bindHeronVisibility(false, page.browser);
	return {
		page,
		bird: page.find(".hero-heron"),
		root: page.document.documentElement,
		timer: page.timers[0],
	};
};

test("a natural peck that came due while the heron slept in view plays when the day wakes it", (t) => {
	const { page, bird, root, timer } = bindNaturalPeck(t);
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	root.setAttribute("data-dark", "");
	timer.callback();
	assert.equal(bird.classList.contains("is-peck"), false);
	root.removeAttribute("data-dark");
	const [darkChange] = page.mutationObservers;
	assert.equal(darkChange.target, root);
	assert.deepEqual(darkChange.options, {
		attributes: true,
		attributeFilter: ["data-dark"],
	});
	darkChange.receive([]);
	assert.equal(bird.classList.contains("is-peck"), true);
});

test("a heron that wakes out of sight pecks only once it is seen", (t) => {
	const { page, bird, root, timer } = bindNaturalPeck(t);
	root.setAttribute("data-dark", "");
	timer.callback();
	root.removeAttribute("data-dark");
	page.mutationObservers[0].receive([]);
	const pecksWhileUnseen = bird.classList.contains("is-peck");
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	assert.deepEqual(
		[pecksWhileUnseen, bird.classList.contains("is-peck")],
		[false, true],
	);
});

test("a heron that wakes in view before its natural peck is due does not peck", (t) => {
	const { page, bird } = bindNaturalPeck(t);
	page.observers[0].receive([{ target: bird, isIntersecting: true }]);
	page.mutationObservers[0].receive([]);
	assert.equal(bird.classList.contains("is-peck"), false);
});
