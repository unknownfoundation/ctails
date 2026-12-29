import { readCalendarDay } from "../addresses/read-calendar-day.mjs";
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

// The menu check and the early script use the same test, including the empty search.
const wholeNumber = /^\d+$/;

export const findAddressProblem = (
	query,
	parameters,
	{ digits = wholeNumber, readDay = readCalendarDay } = {},
) => {
	for (const [name, value] of query) {
		const parameter = parameters.find((entry) => entry.name === name);
		if (!parameter) return `Unknown address parameter “${name}”.`;
		if (
			typeof parameter.values === "object" &&
			!Object.hasOwn(parameter.values, value)
		)
			return `Unknown address value “${name}=${value}”.`;
		if (query.getAll(name).length > 1)
			return `Repeated address parameter “${name}”.`;
		const day = parameter.calendar && readDay(value);
		if (day === null || (parameter.calendar === "month" && value === day))
			return `Unknown calendar value “${name}=${value}”.`;
		if (
			parameter.whole &&
			(!(digits.test(value) && Number.isSafeInteger(Number(value))) ||
				Number(value) < (parameter.minimum ?? 0) ||
				Number(value) > parameter.maximum)
		)
			return `Expected a number for “${name}=${value}”.`;
	}
	return "";
};

const hideReviewScreen = (
	{ location, document, window },
	{ limit, release, whole, parameters },
	{ findProblem, readDay },
) => {
	const query = new URLSearchParams(location.search);
	if (!query.size) return;
	const problem = findProblem(query, parameters, {
		digits: new RegExp(whole),
		readDay,
	});
	const showAddressProblem = (reason) => {
		const message = document.createElement("p");
		message.textContent = reason;
		message.setAttribute("role", "alert");
		message.style.cssText =
			"position:fixed;inset:0 0 auto;z-index:2147483647;margin:0;padding:1em;background:white;color:black";
		document.body.prepend(message);
	};
	if (problem) {
		if (document.body) showAddressProblem(problem);
		else
			document.addEventListener(
				"DOMContentLoaded",
				() => showAddressProblem(problem),
				{ once: true },
			);
		return;
	}
	if (!parameters.some(({ name, hidesPage }) => hidesPage && query.has(name)))
		return;
	const root = document.documentElement;
	// Dialogs take focus and controls measure their boxes before the first picture.
	root.style.opacity = "0";
	const show = (message) => {
		if (message) showAddressProblem(message);
		delete window[release];
		root.style.opacity = "";
		if (root.style.length === 0) root.removeAttribute("style");
		globalThis.clearTimeout?.(timer);
	};
	const timer = setTimeout(show, limit);
	window[release] = show;
};

export const buildReviewOpening = (environment, parameters) => {
	if (!isStateAddressMode(environment)) return "";
	const settings = {
		limit: OPENING_LIMIT_MS,
		release: REVIEW_RELEASE,
		whole: wholeNumber.source,
	};
	const names = parameters.map(
		({ name, values, hidesPage, whole, minimum, maximum, calendar }) => ({
			name,
			values:
				typeof values === "object"
					? Object.fromEntries(
							Object.keys(values).map((value) => [value, true]),
						)
					: undefined,
			hidesPage,
			whole,
			minimum,
			maximum,
			calendar,
		}),
	);
	return `(${hideReviewScreen})(globalThis,${JSON.stringify({ ...settings, parameters: names })},{findProblem:${findAddressProblem},readDay:${readCalendarDay}});`;
};

export const buildReviewStart = (environment, start) =>
	isStateAddressMode(environment)
		? `Promise.resolve(${start}).finally(() => globalThis.window?.[${JSON.stringify(REVIEW_RELEASE)}]?.())`
		: start;
