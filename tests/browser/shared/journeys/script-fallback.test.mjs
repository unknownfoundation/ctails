// The two journeys of the script fallback: a page whose script fails to load stays in its no-script layout, and a page
// opened from its file works. Only a page that has a fallback layout has the first journey: Cloud Soup, whose
// html element loses the class script-ready, and Cloud Balloon, whose html element keeps script-not-ready beside the visible home.
import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";
import { PHONE_TAG_BELOW, viewsOf } from "../support/viewports.mjs";

const SITES = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];

const FALLBACKS = [
	{
		site: "cloudsoup",
		layout: "html:not(.script-ready)",
		shown: "main, #main",
	},
	{ site: "cloudballoon", layout: "html.script-not-ready", shown: "#home" },
];

const deviceTag = (width) => (width < PHONE_TAG_BELOW ? "@phone" : "@desktop");

for (const [, width, height] of viewsOf("360,1440")) {
	for (const { site, layout, shown } of FALLBACKS) {
		test(`${site} returns to its no-script layout when its script fails to load at ${width} ${deviceTag(width)}`, async ({
			page,
		}) => {
			await page.route("**/*.js", (route) => route.abort());
			await page.setViewportSize({ width, height });
			await page.goto(`/${site}/index.html`);
			await expect(page.locator(layout)).toHaveCount(1);
			await expect(page.locator(shown).first()).toBeVisible();
		});
	}

	for (const site of SITES) {
		test(`the ${site} page opened from its file works at ${width} ${deviceTag(width)}`, async ({
			page,
		}) => {
			const pageErrors = [];
			page.on("pageerror", (error) => pageErrors.push(error.message));
			await page.setViewportSize({ width, height });
			await page.goto(
				pathToFileURL(join(ROOT, "dist", site, "index.html")).href,
			);
			await expect(page.locator("main, #main").first()).toBeVisible();
			expect(pageErrors).toEqual([]);
		});
	}
}
