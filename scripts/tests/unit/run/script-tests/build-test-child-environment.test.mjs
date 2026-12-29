import assert from "node:assert/strict";
import { it } from "node:test";
import { buildTestChildEnvironment } from "../../../../run/script-tests/build-test-child-environment.mjs";

it("clears inherited test state and supplies only the requested child state", () => {
	const inherited = {
		NODE_TEST_CONTEXT: "child",
		SITE_STATE_ADDRESSES_ENABLED: "1",
		SITE_TEST_BUILD_READY: "1",
		PATH: "keep",
	};
	assert.deepEqual(buildTestChildEnvironment(inherited), {
		PATH: "keep",
	});
	assert.deepEqual(
		buildTestChildEnvironment(inherited, { reviewAddresses: true }),
		{ PATH: "keep", SITE_STATE_ADDRESSES_ENABLED: "1" },
	);
	assert.deepEqual(buildTestChildEnvironment(inherited, { buildReady: true }), {
		PATH: "keep",
		SITE_TEST_BUILD_READY: "1",
	});
});
