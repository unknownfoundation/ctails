import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizPage } from "../../../../../src/cloudballoon/build/templates/page.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";

it("publishes the static quiz, native windows and ordered scripts for the built page", () => {
	const html = renderQuizPage({}, PAGE_ASSETS);
	assert.match(
		html,
		/<html lang="en" class="no-js" data-product="cloudballoon"/,
	);
	const rules = JSON.parse(html.match(/id="rules">(.*?)<\/script>/)[1]);
	assert.deepEqual(rules.time, { choices: [60, 120, 180], chosen: 120 });
	assert.match(html, /id="home-h"/);
	assert.match(html, /<dialog[^>]+id="d-set"/);
	assert.match(
		html,
		/<script src="sound.js" defer><\/script>\s*<script src="balloon.js" defer>/,
	);
});
