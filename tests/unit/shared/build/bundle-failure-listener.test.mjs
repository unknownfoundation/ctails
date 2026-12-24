import assert from "node:assert/strict";
import { it } from "node:test";
import {
	BUNDLE_MARK,
	buildBundleFailureListener,
} from "../../../../src/shared/build/bundle-failure-listener.mjs";
import { probeBundleFallback } from "../../../support/shared/probe-bundle-fallback.mjs";

const ONERROR_PATTERN = /onerror=/;

it("runs the fallback when a script that carries the mark fails to load, and not when another does", () => {
	const root = { fell: 0 };
	const probe = probeBundleFallback(
		buildBundleFailureListener("document.documentElement.fell += 1"),
		root,
	);
	assert.deepEqual(probe.listeners, [{ type: "error", isCapture: true }]);
	probe.failScript({ src: "press.js" });
	assert.equal(root.fell, 0);
	probe.failScript({ src: "app.js", [BUNDLE_MARK]: "" });
	assert.equal(root.fell, 1);
});

it("carries no inline event handler, which a content policy of hashes refuses", () => {
	assert.doesNotMatch(buildBundleFailureListener("noop()"), ONERROR_PATTERN);
});
