import { readBarMarkup } from "../../../../../src/shared/build/render-bar.mjs";
import { buildFootPresentation } from "../../../../../src/shared/build/foot.mjs";
import { readMastheadLogo } from "../../../../../src/cloudballoon/build/content/drawings.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizPage } from "../../../../../src/cloudballoon/build/templates/page.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import { probeBundleFallback } from "../../../../support/shared/probe-bundle-fallback.mjs";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";

const ID_HOME_HEADING_PATTERN = /id="home-heading"/;

const DIALOG_ID_SET_PATTERN = /<dialog[^>]+id="dialog-set"/;

const SCRIPT_SRC_SOUND_DEFER_PATTERN =
	/<script src="sound.js" defer><\/script>\s*<script src="balloon.js" defer data-bundle><\/script>/;

const LANG_EN_CLASS_SCRIPT_PATTERN =
	/<html lang="en" class="script-not-ready" data-product="cloudballoon"/;

const ID_RULES_SCRIPT_PATTERN = /id="rules">(.*?)<\/script>/;

it("publishes the static quiz, native windows and ordered scripts for the built page", () => {
	const html = renderQuizPage({}, readMastheadLogo(PAGE_ASSETS.logos), {
		bar: readBarMarkup("cloudballoon", PAGE_ASSETS.bar),
		foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
	});
	assert.match(html, LANG_EN_CLASS_SCRIPT_PATTERN);
	const rules = JSON.parse(html.match(ID_RULES_SCRIPT_PATTERN)[1]);
	assert.deepEqual(rules.time, { options: [60, 120, 180], chosen: 120 });
	assert.match(html, ID_HOME_HEADING_PATTERN);
	assert.match(html, DIALOG_ID_SET_PATTERN);
	assert.match(html, SCRIPT_SRC_SOUND_DEFER_PATTERN);
});

it("hands the page back to the styles of a page without a script when its script fails to load", () => {
	const scripts = [
		...listMarkupNodes(
			parseHtml(
				renderQuizPage({}, readMastheadLogo(PAGE_ASSETS.logos), {
					bar: readBarMarkup("cloudballoon", PAGE_ASSETS.bar),
					foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
				}),
			),
		),
	].filter((node) => node.name === "script");
	const early = scripts.find(
		(node) => !(node.attributes.src || node.attributes.type),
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
