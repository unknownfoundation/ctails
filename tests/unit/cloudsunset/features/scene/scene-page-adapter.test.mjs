import assert from "node:assert/strict";
import test from "node:test";
import {
	isAnimated,
	bindSceneVisibility,
	readHeroHeron,
	readSunDisc,
} from "../../../../../src/cloudsunset/features/scene/scene-page-adapter.mjs";
import { registerFixture } from "../../../../fixtures/cloudsunset/register-fixture.mjs";

test("observes the selected scene targets at the supplied threshold", (t) => {
	const page = registerFixture(t, {
		globals: true,
		observes: true,
		animate: true,
	});
	const sun = readSunDisc();
	const bird = readHeroHeron();
	bindSceneVisibility({
		targets: [sun, bird],
		onEntries: () => undefined,
		settings: { threshold: 0.6 },
	});
	assert.deepEqual(page.observers[0].targets, [
		page.find(".sun-disc"),
		page.find(".hero-heron"),
	]);
	assert.deepEqual(page.observers[0].options, { threshold: 0.6 });
	assert.equal(isAnimated(sun), true);
});

test("the adapter reads whether the sun animates from the supplied browser", (t) => {
	const page = registerFixture(t, { animate: true });
	const disc = page.find(".sun-disc");
	assert.equal(isAnimated(disc, page.browser), true);
	page.browser.getComputedStyle = () => ({ animationName: "none" });
	assert.equal(isAnimated(disc, page.browser), false);
});
