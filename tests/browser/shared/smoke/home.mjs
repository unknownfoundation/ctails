// Check home navigation and record the accessibility scan for that site and project.
import { REPORT_FOLDERS } from "../../../../scripts/shared/config/report-folders.mjs";
import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { join } from "node:path";
import { ROOT } from "../../../../src/shared/build/source-files.mjs";
import { writeReport } from "../../../../scripts/shared/repository/report-run.mjs";

export const checkHome = async (site, page, testInfo) => {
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
		folder: REPORT_FOLDERS["smoke"],
	});
	expect(pageErrors).toEqual([]);
};
