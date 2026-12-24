import assert from "node:assert/strict";
import test from "node:test";
import { drawing } from "../../../../src/cloudsunset/pages/drawings.mjs";

test("the named cloud drawing emits its own SVG", () => {
	assert.match(drawing("cloud"), /^<svg\b[^>]*>.*<\/svg>$/s);
});
