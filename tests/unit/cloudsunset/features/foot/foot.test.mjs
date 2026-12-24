import assert from "node:assert/strict";
import { it } from "node:test";
import { readFootHeron } from "../../../../../src/cloudsunset/features/foot/foot.mjs";

it("returns the closing heron when the page also has a hero heron", () => {
	const close = {};
	const hero = {};
	const drawings = { ".close-heron": close, ".hero-heron": hero };
	const browser = {
		document: { querySelector: (selector) => drawings[selector] },
	};
	assert.equal(readFootHeron(browser), close);
});
