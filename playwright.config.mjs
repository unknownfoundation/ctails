// Serve the production build for Chromium smoke coverage.
import { defineConfig } from "@playwright/test";

const port = 9765;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
	testDir: "./tests/smoke",
	testMatch: "**/*-smoke.mjs",
	outputDir: "./reports/smoke/artifacts",
	webServer: {
		command: `npm run build && npm run serve -- --port=${port}`,
		url: baseURL,
	},
	use: { baseURL, browserName: "chromium" },
	projects: [
		{
			name: "desktop",
			use: { viewport: { width: 1440, height: 900 } },
		},
		{
			name: "phone",
			use: {
				viewport: { width: 360, height: 800 },
				hasTouch: true,
				isMobile: true,
			},
		},
	],
});
