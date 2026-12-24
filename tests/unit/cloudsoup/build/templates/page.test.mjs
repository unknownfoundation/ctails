import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPage } from "../../../../../src/cloudsoup/build/templates/page.mjs";
import { homeArea } from "../../../../../src/cloudsoup/build/content/read-reference.mjs";
import { FAMILY_ENTRIES } from "../../../../../src/sites.mjs";

it("places the passed view after the family header and before the native About sheet", () => {
	const markup = renderPage(
		{
			at: "cloudsoup/index.html",
			kind: "area",
			area: homeArea,
			title: "Example page",
			main: "<p>Example body</p>",
		},
		"cloudsoup",
		{},
		{ bar: FAMILY_ENTRIES.siteBar, foot: FAMILY_ENTRIES.siteFoot },
	);
	assert.match(markup, /<title[^>]*>Example page<\/title>/);
	assert.match(markup, /<main id="main" tabindex="-1">\n<p>Example body<\/p>/);
	assert.ok(markup.indexOf('id="main"') < markup.indexOf('id="about"'));
});
