import * as node from "node:test";
import { test as playwright } from "@playwright/test";
import { withPlaywrightBrowser } from "./browser-session.mjs";

const isPlaywright = process.env.CTALES_PLAYWRIGHT === "1";

const runCase = async (testInfo, work) => {
	const cleanups = [];
	const context = {
		after: (cleanup) => cleanups.push(cleanup),
		attach: (name, options) => testInfo.attach(name, options),
		diagnostic: (message) =>
			testInfo.annotations.push({ type: "diagnostic", description: message }),
		test: (title, work) =>
			playwright.step(title, () => runCase(testInfo, work)),
	};
	try {
		await work(context);
	} finally {
		for (const cleanup of cleanups) await cleanup();
	}
};

export const usingBrowser = (work) => {
	if (!isPlaywright) return work;
	return ({ browserSession: _session }, testInfo) => runCase(testInfo, work);
};

const comparison = Object.assign((...arguments_) => node.it(...arguments_), {
	describe: node.describe,
	beforeAll: node.before,
	afterAll: node.after,
	beforeEach: node.beforeEach,
	afterEach: node.afterEach,
});

const provideBrowserSession = ({ browser, playwright }, use, workerInfo) => {
	const options = workerInfo.project.use;
	const launchSoftwareRaster = () =>
		playwright.chromium.launch({
			...options.launchOptions,
			headless: options.headless,
			args: [...(options.launchOptions?.args ?? []), "--disable-gpu"],
		});
	return withPlaywrightBrowser(browser, options, use, launchSoftwareRaster);
};

const browserTest = playwright.extend({
	browserSession: [provideBrowserSession, { scope: "worker", auto: true }],
});

export const test = isPlaywright ? browserTest : comparison;
