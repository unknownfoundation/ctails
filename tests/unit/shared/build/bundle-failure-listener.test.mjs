import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBundleFailureListener } from "../../../../src/shared/build/bundle-failure-listener.mjs";
import { buildPageNavigationProbe } from "../../../support/shared/install-browser-globals.mjs";

const ONERROR_PATTERN = /onerror=/;

it("carries no inline event handler, which a content policy of hashes refuses", () => {
	assert.doesNotMatch(buildBundleFailureListener("noop()"), ONERROR_PATTERN);
});

it("a failed marked script runs the fallback without navigating", () => {
	const events = [];
	const { location, requests } = buildPageNavigationProbe();
	const root = { fell: 0 };
	const sandbox = {
		document: {
			documentElement: root,
			addEventListener: (type, listener, capture) =>
				events.push({ type, listener, capture }),
		},
		location,
	};
	runInNewContext(
		buildBundleFailureListener("document.documentElement.fell += 1"),
		sandbox,
	);
	assert.equal(events.length, 1);
	const [event] = events;
	assert.equal(event.type, "error");
	assert.equal(event.capture, true);
	event.listener({ target: { hasAttribute: () => false } });
	assert.equal(root.fell, 0);
	event.listener({
		target: { hasAttribute: (name) => name === "data-bundle" },
	});
	assert.equal(root.fell, 1);
	assert.deepEqual(requests, []);
});
