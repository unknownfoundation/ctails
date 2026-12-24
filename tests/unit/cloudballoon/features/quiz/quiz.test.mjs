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
    import { bindReviewAddress } from "./src/cloudballoon/features/quiz/managers/review-address.mjs";
    import { shouldPartClouds } from "./src/cloudballoon/features/quiz/quiz.mjs";
    import { bindQuizEntrance } from "./src/cloudballoon/features/flight/managers/entrance.mjs";
    writeQuizPageBindings({ params: { state: "state", dialog: "dialog" }, reviewQuery: new URLSearchParams("state=question") }, readQuizElements);
    bindReviewAddress();
    bindQuizEntrance({ shouldPartClouds: shouldPartClouds() });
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
