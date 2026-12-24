import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { buildBrowserBundle } from "../../../../shared/browser-bundles/build-browser-bundle.mjs";

const LEADING_USE_STRICT_PATTERN = /^'use strict';/;

it("lowers optional chaining for the JavaScript target and preserves its result", () => {
	const source = "out.value = source?.answer;";
	const requests = [];
	const compile = (request) => {
		requests.push(request);
		return buildSync(request);
	};
	const work = fileURLToPath(new URL(".", import.meta.url));
	const input = { contents: source, output: "app.js", minify: false, compile };
	const modern = buildBrowserBundle(work, input, BUNDLE_SETTINGS).text;
	const older = buildBrowserBundle(work, input, {
		...BUNDLE_SETTINGS,
		target: "chrome70",
	}).text;
	assert.deepEqual(
		requests.map(({ target }) => target),
		[BUNDLE_SETTINGS.target, "chrome70"],
	);
	assert.ok(modern.includes("?."));
	assert.ok(!older.includes("?."), older);
	for (const request of requests) {
		assert.equal(request.platform, "browser");
		assert.equal(request.format, "iife");
		assert.equal(request.splitting, false);
		assert.equal(request.treeShaking, true);
		assert.equal(request.legalComments, "inline");
		assert.equal(request.write, false);
		assert.equal(request.minify, false);
		assert.deepEqual(request.banner, { js: "'use strict';" });
	}
	assert.match(older, LEADING_USE_STRICT_PATTERN);

	const out = {};
	runInNewContext(older, { out, source: { answer: 42 } });
	assert.equal(out.value, 42);
});
