import assert from "node:assert/strict";
import test from "node:test";
import {
	paintDrawingPlaying,
	paintSceneDay,
} from "../../../../../../src/cloudsunset/features/scene/views/scene-state.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("the scene’s numeric properties and night marks take only their supplied values", (t) => {
	const page = registerFixture(t);
	const root = page.document.documentElement;
	paintSceneDay(
		root,
		{ share: 0.125, rise: 0.5, night: 1 },
		{ dark: true, atNight: true },
	);
	assert.deepEqual(
		[...page.properties],
		[
			["--share", "0.1250"],
			["--rise-fraction", "0.5000"],
			["--night", "1.000"],
		],
	);
	assert.deepEqual(
		[root.hasAttribute("data-dark"), root.hasAttribute("data-night")],
		[true, true],
	);
});

test("the drawing’s replay class follows the supplied playing state", (t) => {
	const drawing = registerFixture(t).find(".section-drawing");
	paintDrawingPlaying(drawing, true);
	assert.equal(drawing.classList.contains("is-play"), true);
	paintDrawingPlaying(drawing, false);
	assert.equal(drawing.classList.contains("is-play"), false);
});
