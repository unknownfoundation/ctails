import { MANUAL_PECK_COUNT } from "../../../../../../src/cloudsunset/features/scene/config/scene-motion.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFootHeron } from "../../../../../../src/cloudsunset/features/foot/foot.mjs";
import { bindHeronReplay } from "../../../../../../src/cloudsunset/features/scene/managers/heron-replay.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("only a point on the hero heron can peck twice and then start flight", (t) => {
	const page = registerFixture(t);
	const bird = page.find(".hero-heron");
	bird.getBoundingClientRect = () => ({
		left: 0,
		right: 20,
		top: 0,
		bottom: 20,
	});
	const replay = bindHeronReplay(readFootHeron, page.browser);
	assert.equal(replay({ clientX: 21, clientY: 10 }), false);
	const hit = { clientX: 20, clientY: 0 };
	assert.equal(replay(hit), true);
	assert.equal(replay(hit), true);
	assert.equal(bird.classList.contains("is-peck"), true);
	assert.equal(replay(hit), true);
	assert.equal(bird.classList.contains("is-off"), true);
	assert.equal(replay(hit), false);
});

test("the footer heron disappears at the completion of its own flight", (t) => {
	const page = registerFixture(t);
	const bird = page.find(".close-heron");
	bindHeronReplay(readFootHeron, page.browser);
	page.emit(bird, "click");
	assert.equal(bird.classList.contains("is-off"), true);
	page.emit(bird, "animationend", { animationName: "peck-tilt" });
	assert.equal(bird.classList.contains("is-gone"), false);
	page.emit(bird, "animationend", { animationName: "fly-off" });
	assert.equal(bird.classList.contains("is-gone"), true);
});

test("the hero clears its peck before flight and disappears on its own flight end", (t) => {
	const page = registerFixture(t);
	const hero = page.find(".hero-heron");
	hero.getBoundingClientRect = () => ({
		left: 0,
		right: 20,
		top: 0,
		bottom: 20,
	});
	const replay = bindHeronReplay(readFootHeron, page.browser);
	for (const _ of [1, 2, 3]) replay({ clientX: 3, clientY: 3 });
	assert.equal(hero.classList.contains("is-peck"), false);
	page.emit(hero, "animationend", { animationName: "peck-tilt" });
	assert.equal(hero.classList.contains("is-gone"), false);
	page.emit(hero, "animationend", { animationName: "fly-up" });
	assert.equal(hero.classList.contains("is-gone"), true);
});

test("the heron retains two manual pecks before flight", () => {
	assert.equal(MANUAL_PECK_COUNT, 2);
});
