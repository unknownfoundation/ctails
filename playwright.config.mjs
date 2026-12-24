import { defineConfig } from "@playwright/test";
import {
	DESKTOP_PROJECT,
	PREVIEW_PORT,
} from "./tests/browser/shared/support/viewports.mjs";

// One project for each kind of browser test, collected from tests/browser/<site>/<kind>/ only: a node test beside a helper
// in a support folder is never Playwright's. A test opens the widths it names (360 as a phone, 1440 as a desktop) and
// carries @phone or @desktop in its title where it stands at one width, so `--grep` selects a device.
const kinds = ["elements", "pages", "journeys", "motion"];

const baseURL = `http://127.0.0.1:${PREVIEW_PORT}`;

// Selects the Playwright session in tests/browser/shared/support/browser-session.mjs over the DevTools launcher the review tools use.
process.env.CTALES_PLAYWRIGHT = "1";

export default defineConfig({
	// Build tools load configuration through both native ESM and createRequire.
	build: { external: ["**/src/**", "**/scripts/**"] },
	outputDir: "./reports/browser/artifacts",
	forbidOnly: true,
	retries: 0,
	workers: 1,
	// A guard against a test that hangs, never a budget: a slow test is read from the report's durations, and only a test
	// that stands still for two minutes is stopped.
	timeout: 120_000,
	reporter: [
		["list"],
		["json", { outputFile: "./reports/browser/results.json" }],
	],
	webServer: {
		command: `npm run serve -- --port=${PREVIEW_PORT}`,
		url: baseURL,
	},
	use: {
		baseURL,
		browserName: "chromium",
		launchOptions: {
			ignoreDefaultArgs: ["--hide-scrollbars"],
			...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
		},
		trace: "retain-on-failure",
	},
	projects: kinds.map((kind) => ({
		name: kind,
		testDir: "./tests/browser",
		testMatch: new RegExp(`/tests/browser/[^/]+/${kind}/.*\\.test\\.mjs$`),
		use: DESKTOP_PROJECT,
	})),
});
