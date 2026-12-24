import assert from "node:assert/strict";
import test from "node:test";
import { renderPages } from "../../../../src/cloudsunset/build/render-pages.mjs";

test("rejects a malformed checked-day request at the command entry", (t) => {
	t.mock.method(process.stderr, "write", () => true);
	assert.equal(
		renderPages({
			settings: {},
			argumentsList: ["--checked-on", "not-a-date"],
			readStamp: () => ({}),
			pageAssets: {},
		}),
		2,
	);
});
