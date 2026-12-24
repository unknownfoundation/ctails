import assert from "node:assert/strict";
import test from "node:test";
import { renderAwsReference } from "../../../../../src/cloudsunset/build/templates/about-credits.mjs";

const HREF_HTTPS_DOCS_AWS_PATTERN =
	/href="https:\/\/docs\.aws\.amazon\.com\/"[^>]*target="_blank"/;

const DATA_LABEL_CREDITS_DOCUMENTATION_PATTERN =
	/data-label="credits.documentation"/;

test("exposes a named AWS reference using the supplied role", () => {
	const markup = renderAwsReference(
		"https://docs.aws.amazon.com/",
		"credits.documentation",
	);
	assert.match(markup, HREF_HTTPS_DOCS_AWS_PATTERN);
	assert.match(markup, DATA_LABEL_CREDITS_DOCUMENTATION_PATTERN);
});
