import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizAboutBody } from "../../../../../src/cloudballoon/build/templates/about-credits.mjs";

it("renders Balloon privacy, programme credit and a separate licence section", () => {
	const html = renderQuizAboutBody();
	assert.match(html, /data-label="about.parts.privacy.cloudballoon"/);
	assert.match(html, /data-label="credits.ownLicence"/);
	assert.match(html, /target="_blank" rel="noopener"/);
});
