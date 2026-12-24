// Test builds opt in explicitly so preview URLs cannot activate fixtures in a published build.
const REVIEW_MODE_VARIABLE = "SITE_REVIEW_ADDRESSES";

const REVIEW_MODE_ENABLED = "1";

export const REVIEW_CASES_FILE = "review-cases.html";

export const isReviewAddressMode = (environment) => {
	return environment[REVIEW_MODE_VARIABLE] === REVIEW_MODE_ENABLED;
};

export const buildReviewEnvironment = (environment, { reviewAddresses }) => {
	const { [REVIEW_MODE_VARIABLE]: _reviewMode, ...buildEnvironment } =
		environment;

	if (reviewAddresses)
		buildEnvironment[REVIEW_MODE_VARIABLE] = REVIEW_MODE_ENABLED;

	return buildEnvironment;
};

export const buildReviewQuerySource = (environment) => {
	return `new URLSearchParams(${isReviewAddressMode(environment) ? "location.search" : ""})`;
};
