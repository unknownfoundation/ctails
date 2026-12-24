import assert from "node:assert/strict";
import test from "node:test";
import { renderPages } from "../../../../src/cloudsunset/build/render-pages.mjs";

test("rejects a malformed checked-day request at the command entry", (t) => {
	t.mock.method(console, "error", () => {});
	assert.equal(
		renderPages({}, ["--checked-on", "not-a-date"], () => ({}), {}),
		2,
	);
});
