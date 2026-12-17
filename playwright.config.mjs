import { defineConfig } from "@playwright/test";
import {
	DESKTOP_PROJECT,
	PHONE_PROJECT,
	PREVIEW_PORT,
} from "./tests/browser/shared/viewports.mjs";
const sites = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];

const baseURL = `http://127.0.0.1:${PREVIEW_PORT}`;
const devices = { desktop: DESKTOP_PROJECT, phone: PHONE_PROJECT };

process.env.CTALES_PLAYWRIGHT = "1";

export default defineConfig({
	// Build tools load configuration through both native ESM and createRequire.
	build: { external: ["**/src/**", "**/scripts/**"] },
	testDir: "./tests/browser",
	outputDir: "./reports/browser/artifacts",
	forbidOnly: true,
	retries: 0,
	workers: 1,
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
		launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
		trace: "retain-on-failure",
	},
	projects: sites.flatMap((site) =>
		Object.entries(devices).map(([device, use]) => ({
			name: `${site}-${device}`,
			metadata: { site, device },
			grepInvert: device === "phone" ? /@desktop/ : /@phone/,
			testMatch: [
				`**/${site}/**/*.test.mjs`,
				...(site === "cloudballoon" ? ["**/shared/**/*.test.mjs"] : []),
			],
			use,
		})),
	),
});
