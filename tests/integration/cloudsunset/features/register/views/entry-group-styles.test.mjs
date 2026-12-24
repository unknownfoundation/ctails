import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

const SECTION_LISTS_UL_SOURCE_PATTERN =
	/\.section-lists ul \{[^}]*--source-link-inline-size: auto/;

const SOURCE_LINK_INLINE_SIZE_PATTERN = /\.source-link \{[^}]*inline-size/;

it("Sunset’s schedule links fill their tiles instead of shrinking to their words", () => {
	const css = readFileSync(
		new URL(
			"../../../../../../src/cloudsunset/features/register/views/entry-groups.css",
			import.meta.url,
		),
		"utf8",
	);
	assert.match(css, SECTION_LISTS_UL_SOURCE_PATTERN);
	assert.doesNotMatch(css, SOURCE_LINK_INLINE_SIZE_PATTERN);
});
