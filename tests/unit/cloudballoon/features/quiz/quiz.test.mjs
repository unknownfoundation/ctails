import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";

it("the entrance schedules settled after two frames even on a review address", () => {
	const { text } = buildBrowserBundle(
		ROOT,
		{
			output: "entrance-probe.js",
			contents: `
    import { writeQuizPageBindings } from "./src/cloudballoon/adapters/page-elements.mjs";
    import { readQuizElements } from "./src/cloudballoon/features/quiz/quiz.mjs";
    import { resolveReviewOpening } from "./src/cloudballoon/features/quiz/quiz.mjs";
    import { bindQuizEntrance } from "./src/cloudballoon/features/flight/managers/entrance.mjs";
    writeQuizPageBindings(readQuizElements);
    const opening = resolveReviewOpening({ params: { screen: "screen", dialog: "dialog" }, reviewQuery: new URLSearchParams("screen=question") });
    bindQuizEntrance({ shouldPartClouds: opening.hasEntrance });
  `,
		},
		BUNDLE_SETTINGS,
	);
	const classes = new Set(),
		frames = [];
	const world = { classList: { add: (name) => classes.add(name) } };
	runInNewContext(text, {
		URLSearchParams,
		window: {},
		document: {
			querySelector: (selector) =>
				selector === ".world" ? world : { textContent: "{}" },
			querySelectorAll: () => [],
		},
		getComputedStyle: () => ({}),
		requestAnimationFrame: (callback) => frames.push(callback),
	});
	assert.equal(classes.has("settled"), false);
	assert.equal(frames.length, 1);
	frames.shift()();
	assert.equal(classes.has("settled"), false);
	assert.equal(frames.length, 1);
	frames.shift()();
	assert.equal(classes.has("settled"), true);
});
