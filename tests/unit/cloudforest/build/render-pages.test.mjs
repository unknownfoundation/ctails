// The Forest renderer gets build identity before it registers any output.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPages } from "../../../../src/cloudforest/build/render-pages.mjs";

it("reports a failed stamp reader before yielding an asset task", () => {
	const failure = new Error("stamp unavailable");
	let calls = 0;
	const render = renderPages({
		settings: {},
		argumentsList: [],
		readStamp: () => {
			calls += 1;
			throw failure;
		},
		pageAssets: {},
	});
	assert.equal(calls, 0);
	assert.throws(() => render.next(), failure);
	assert.equal(calls, 1);
});
