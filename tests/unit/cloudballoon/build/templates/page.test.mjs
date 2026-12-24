import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizPage } from "../../../../../src/cloudballoon/build/templates/page.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { probeBundleFallback } from "../../../../support/shared/probe-bundle-fallback.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";

it("publishes the static quiz, native windows and ordered scripts for the built page", () => {
	const html = renderQuizPage({}, PAGE_ASSETS);
	assert.match(
		html,
		/<html lang="en" class="script-not-ready" data-product="cloudballoon"/,
	);
	const rules = JSON.parse(html.match(/id="rules">(.*?)<\/script>/)[1]);
	assert.deepEqual(rules.time, { choices: [60, 120, 180], chosen: 120 });
	assert.match(html, /id="home-heading"/);
	assert.match(html, /<dialog[^>]+id="dialog-set"/);
	assert.match(
		html,
		/<script src="sound.js" defer><\/script>\s*<script src="balloon.js" defer data-bundle><\/script>/,
	);
});

it("hands the page back to the styles of a page without a script when its script fails to load", () => {
	const scripts = [
		...listMarkupNodes(parseHtml(renderQuizPage({}, PAGE_ASSETS))),
	].filter((node) => node.name === "script");
	const early = scripts.find(
		(node) => !node.attributes.src && !node.attributes.type,
	);
	const pageScript = scripts.find(
		(node) => node.attributes.src === "balloon.js",
	);
	const documentElement = { className: "script-not-ready" };
	const probe = probeBundleFallback(early.children[0].text, documentElement);
	assert.equal(documentElement.className, "script-ready");
	probe.failScript({});
	assert.equal(documentElement.className, "script-ready");
	probe.failScript(pageScript.attributes);
	assert.equal(documentElement.className, "script-not-ready");
});
