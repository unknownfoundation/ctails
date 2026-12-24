import assert from "node:assert/strict";
import test from "node:test";
import { drawing } from "../../../../../src/cloudsunset/build/content/drawings.mjs";

test("the named cloud drawing emits its own SVG", () => {
	assert.match(drawing("cloud"), /^<svg\b[^>]*>.*<\/svg>$/s);
});
