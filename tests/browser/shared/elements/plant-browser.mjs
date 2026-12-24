import { test } from "../support/register-case.mjs";
import { rmSync } from "node:fs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import { browser } from "../support/browser-session.mjs";
import { addressPage } from "../support/addresses/page.mjs";

export const registerPlantBrowser = ({ prefix, port, view, opened }) => {
	let folder, tab;
	test.beforeAll(async () => {
		folder = buildTestScratch(prefix);
		tab = await browser(port, { watchConsole: true });
		const page = addressPage(tab);
		opened({ folder, tab, page });
		await page.setViewport(view);
	});
	test.afterAll(async () => {
		await tab?.close();
		if (folder) rmSync(folder, { recursive: true, force: true });
	});
};
