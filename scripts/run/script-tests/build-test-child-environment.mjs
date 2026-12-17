// A child suite reports independently and receives its own build readiness.
import { buildReviewEnvironment } from "../../../src/shared/build/review-addresses.mjs";

export const buildTestChildEnvironment = (
	input,
	{ reviewAddresses = false, buildReady = false } = {},
) => {
	const {
		NODE_TEST_CONTEXT: _parentReporter,
		SITE_TEST_BUILD_READY: _parentBuildReady,
		...inherited
	} = input;
	const environment = buildReviewEnvironment(inherited, { reviewAddresses });

	if (buildReady) environment.SITE_TEST_BUILD_READY = "1";

	return environment;
};
