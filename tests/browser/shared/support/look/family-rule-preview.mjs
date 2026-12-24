import assert from "node:assert/strict";
import { browser } from "../browser-session.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { PORT, VIEWS, builtAddress } from "./catalogue-page.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";

export const openFamilyRulePreview = () => {
	let tab, page;
	openPreviewFixture(
		() => browser(PORT, { steady: true }),
		(preview) => {
			tab = preview;
			page = addressPage(tab);
		},
	);
	const open = async (site, address, view) => {
		const base = process.env.RULES_PREVIEW;
		const url = base
			? new URL(`${site}/${address}`, base).href
			: builtAddress(site, address);
		await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
		await page.open(url);
		await tab.js("document.fonts.ready.then(() => true)");
		assert.equal(await tab.js("location.href"), url);
		await page.until(
			reachedState,
			`The page did not reach ${address}`,
			site,
			`${site}/${address}`,
			view.width === VIEWS[0].width,
		);
	};
	return { open, current: () => ({ tab, page }) };
};
