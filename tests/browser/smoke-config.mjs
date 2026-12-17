import { defineConfig } from "@playwright/test";
import {
	DESKTOP_PROJECT,
	PHONE_PROJECT,
	PREVIEW_PORT,
} from "./shared/viewports.mjs";

const baseURL = `http://127.0.0.1:${PREVIEW_PORT}`;

export default defineConfig({
	testDir: ".",
	testMatch: "**/home.test.mjs",
	outputDir: "../../reports/smoke/artifacts",
	webServer: {
		command: `npm run build && npm run serve -- --port=${PREVIEW_PORT}`,
		cwd: new URL("../../", import.meta.url).pathname,
		url: baseURL,
	},
	use: { baseURL, browserName: "chromium" },
	retries: 0,
	projects: [
		{ name: "desktop", use: DESKTOP_PROJECT },
		{ name: "phone", use: PHONE_PROJECT },
	],
});
