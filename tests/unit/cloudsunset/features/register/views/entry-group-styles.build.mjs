import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

it("Sunset’s schedule links fill their tiles instead of shrinking to their words", () => {
	const css = readFileSync(
		new URL(
			"../../../../../../src/cloudsunset/features/register/views/entry-groups.css",
			import.meta.url,
		),
		"utf8",
	);
	assert.match(
		css,
		/\.section-lists ul \{[^}]*--source-link-inline-size: auto/,
	);
	assert.doesNotMatch(css, /\.source-link \{[^}]*inline-size/);
});
