// Check home navigation and record the accessibility scan for that site and project.
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { join } from "node:path";
import { ROOT } from "../../scripts/build/places.mjs";
import { REPORT_FOLDERS, writeReport } from "../../scripts/test/report-run.mjs";

export async function checkHome(site, page, testInfo) {
	const pageErrors = [];
	page.on("pageerror", (error) => pageErrors.push(error.message));

	const response = await page.goto(`/${site}/`, { waitUntil: "load" });
	expect(response?.ok(), `HTTP status ${response?.status()}`).toBe(true);
	const { violations } = await new AxeBuilder({ page }).analyze();
	const report = join(
		ROOT,
		REPORT_FOLDERS.smoke,
		`${site}-${testInfo.project.name}.json`,
	);
	writeReport(report, JSON.stringify(violations, null, 2) + "\n", {
		site: ROOT,
		kind: "smoke",
	});
	expect(pageErrors).toEqual([]);
}
