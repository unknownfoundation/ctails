import { test as playwright } from "@playwright/test";
import { withPlaywrightBrowser } from "./browser-session.mjs";

const runCase = async (testInfo, work, extras = {}) => {
	const cleanups = [];
	const context = {
		...extras,
		after: (cleanup) => cleanups.push(cleanup),
		attach: (name, options) => testInfo.attach(name, options),
		diagnostic: (message) =>
			testInfo.annotations.push({ type: "diagnostic", description: message }),
		test: (title, stepWork) =>
			playwright.step(title, () => runCase(testInfo, stepWork, extras)),
	};
	try {
		await work(context);
	} finally {
		for (const cleanup of cleanups) await cleanup();
	}
};

export const usingBrowser = (work) => {
	return ({ browserSession: _session }, testInfo) => runCase(testInfo, work);
};

// A case that also needs the fixture page Playwright opens for it, at the viewport the case sets.
export const usingPlaywrightPage = (work) => {
	return ({ browserSession: _session, page }, testInfo) =>
		runCase(testInfo, work, { page });
};

const provideBrowserSession = (
	{ browser, playwright: playwrightDriver },
	use,
	workerInfo,
) => {
	const options = workerInfo.project.use;
	const launchSoftwareRaster = () =>
		playwrightDriver.chromium.launch({
			...options.launchOptions,
			headless: options.headless,
			args: [...(options.launchOptions?.args ?? []), "--disable-gpu"],
		});
	return withPlaywrightBrowser({
		browserDriver: browser,
		settings: options,
		use,
		launchSoftwareRaster,
	});
};

export const test = playwright.extend({
	browserSession: [provideBrowserSession, { scope: "worker", auto: true }],
});
