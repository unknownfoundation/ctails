import { readBarMarkup } from "../../../../../src/shared/build/render-bar.mjs";
import { buildFootPresentation } from "../../../../../src/shared/build/foot.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPage } from "../../../../../src/cloudsoup/build/templates/page.mjs";
import { readPageInputs } from "../../../../../src/cloudsoup/build/templates/presentation.mjs";
import { homeArea } from "../../../../../src/cloudsoup/build/content/read-reference.mjs";
import { FAMILY_ENTRIES } from "../../../../../src/sites.mjs";

const { leavingMark } = readPageInputs();

const TITLE_EXAMPLE_PAGE_PATTERN = /<title[^>]*>Example page<\/title>/;

const MAIN_ID_EXAMPLE_PATTERN = /<main id="main">\n<p>Example body<\/p>/;

it("places the passed view after the family header and before the native About sheet", () => {
	const markup = renderPage({
		view: {
			at: "cloudsoup/index.html",
			kind: "area",
			area: homeArea,
			title: "Example page",
			main: "<p>Example body</p>",
			navigationBar: "",
		},
		buildStamp: {},
		leavingMark,
		navigation: {
			bar: readBarMarkup("cloudsoup", FAMILY_ENTRIES.siteBar),
			foot: buildFootPresentation({ templatePath: FAMILY_ENTRIES.siteFoot }),
		},
	});
	assert.match(markup, TITLE_EXAMPLE_PAGE_PATTERN);
	assert.match(markup, MAIN_ID_EXAMPLE_PATTERN);
	assert.ok(markup.indexOf('id="main"') < markup.indexOf('id="about"'));
});
