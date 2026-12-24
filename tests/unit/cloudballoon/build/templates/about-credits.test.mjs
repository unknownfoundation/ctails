import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizAboutBody } from "../../../../../src/cloudballoon/build/templates/about-credits.mjs";

const DATA_LABEL_ABOUT_PARTS_PATTERN =
	/data-label="about.parts.privacy.cloudballoon"/;

const DATA_LABEL_CREDITS_OWN_LICENCE_PATTERN =
	/data-label="credits.ownLicence"/;

const TARGET_BLANK_REL_NOOPENER_PATTERN =
	/target="_blank" rel="noopener noreferrer"/;

it("renders Balloon privacy, programme credit and a separate licence section", () => {
	const html = renderQuizAboutBody();
	assert.match(html, DATA_LABEL_ABOUT_PARTS_PATTERN);
	assert.match(html, DATA_LABEL_CREDITS_OWN_LICENCE_PATTERN);
	assert.match(html, TARGET_BLANK_REL_NOOPENER_PATTERN);
});
