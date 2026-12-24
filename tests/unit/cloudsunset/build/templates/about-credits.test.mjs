import assert from "node:assert/strict";
import test from "node:test";
import { renderAwsReference } from "../../../../../src/cloudsunset/build/templates/about-credits.mjs";

test("exposes a named AWS reference using the supplied role", () => {
	const markup = renderAwsReference(
		"https://docs.aws.amazon.com/",
		"credits.documentation",
	);
	assert.match(
		markup,
		/href="https:\/\/docs\.aws\.amazon\.com\/"[^>]*target="_blank"/,
	);
	assert.match(markup, /data-label="credits.documentation"/);
});
