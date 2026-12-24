import { test } from "../register-case.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { browser } from "../browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "./catalogue-page.mjs";

// Opens each built address of the family at every width in one preview session and hands the registering function its page.
export const registerFamilyObservations = (register) => {
	let tab, page;

	const open = async (product, address, view) => {
		const preview = process.env.RULES_PREVIEW;
		const url = preview
			? new URL(`${product}/${address}`, preview).href
			: builtAddress(product, address);
		await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
		await page.open(url);
		await tab.settle();
		await page.until(
			reachedState,
			`${url} did not open`,
			product,
			`${product}/${address}`,
			view.width === VIEWS[0].width,
		);
		await tab.js("document.fonts.ready.then(() => true)");
	};

	test.describe("Remaining family rules", () => {
		openPreviewFixture(
			() => browser(PORT, { steady: true }),
			(preview) => {
				tab = preview;
				page = addressPage(tab);
			},
		);
		const current = () => ({ tab, page });
		for (const view of VIEWS) register(view, current, open);
	});
};
