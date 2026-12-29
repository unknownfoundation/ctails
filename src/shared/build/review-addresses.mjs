// Test builds opt in explicitly so preview URLs cannot activate fixtures in a published build.
const STATE_ADDRESSES_VARIABLE = "SITE_STATE_ADDRESSES_ENABLED";

const STATE_ADDRESSES_ENABLED = "1";

export const REVIEW_CASES_FILE = "review-cases.html";

export const isStateAddressMode = (environment) => {
	return environment[STATE_ADDRESSES_VARIABLE] === STATE_ADDRESSES_ENABLED;
};

export const buildReviewEnvironment = (environment, { reviewAddresses }) => {
	const {
		[STATE_ADDRESSES_VARIABLE]: _stateAddressesEnabled,
		...buildEnvironment
	} = environment;

	if (reviewAddresses)
		buildEnvironment[STATE_ADDRESSES_VARIABLE] = STATE_ADDRESSES_ENABLED;

	return buildEnvironment;
};

export const buildReviewQuerySource = (environment) => {
	return `new URLSearchParams(${isStateAddressMode(environment) ? "location.search" : ""})`;
};

// The menu can release a stalled document through the same hook it watches for readiness.
export const REVIEW_RELEASE = "showReviewScreen";

// A broken script must still leave the reader a page, even if its start never settles.
const OPENING_LIMIT_MS = 5000;

const hideReviewScreen = (parameters, limit, release) => {
	const query = new URLSearchParams(location.search);
	if (!parameters.some((name) => query.has(name))) return;
	const root = document.documentElement;
	// Dialogs take focus and controls measure their boxes before the first picture.
	root.style.opacity = "0";
	const show = () => {
		delete window[release];
		root.style.opacity = "";
		if (root.style.length === 0) root.removeAttribute("style");
		clearTimeout(timer);
	};
	const timer = setTimeout(show, limit);
	window[release] = show;
};

export const buildReviewOpening = (environment, parameters) =>
	isStateAddressMode(environment)
		? `(${hideReviewScreen})(${JSON.stringify(parameters)},${OPENING_LIMIT_MS},${JSON.stringify(REVIEW_RELEASE)});`
		: "";

export const buildReviewStart = (environment, start) =>
	isStateAddressMode(environment)
		? `Promise.resolve(${start}).finally(() => globalThis.window?.[${JSON.stringify(REVIEW_RELEASE)}]?.())`
		: start;
