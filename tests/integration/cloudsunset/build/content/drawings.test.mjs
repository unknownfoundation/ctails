import assert from "node:assert/strict";
import test from "node:test";
import { renderDrawing } from "../../../../../src/cloudsunset/build/content/drawings.mjs";

const SVG_PATTERN = /^<svg\b[^>]*>.*<\/svg>$/s;

test("the named cloud drawing emits its own SVG", () => {
	assert.match(renderDrawing("cloud"), SVG_PATTERN);
});
