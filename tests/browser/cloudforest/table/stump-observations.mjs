// Usage:
// The stump's box on a desktop is the earlier build's: the table's whole box, from behind the head to the foot, and its browns are the earlier build's.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { loadPreviewPage } from "../../shared/load-preview-page.mjs";
import { openTable } from "./table-page.mjs";

export const registerStumpObservations = () => {
	const LAST_CARD_TABLE = "?state=choose";
	const DESKTOP = [1440, 900];
	const LAPTOPS = [
		[1280, 720],
		[1024, 768],
	];
	const ROUNDING = 1;
	const BOXES = `(() => {
	  const box = element => element.getBoundingClientRect().toJSON();
	  return {table:box(document.querySelector('#table')),stump:box(document.querySelector('.stump'))};
	})()`;

	// the earlier build's stump, as it paints: the bark (#4e2e1a), the lighter ring tone (#8a5a33) and the darker one (#7a4a2a)
	const EARLIER_BROWNS = {
		bark: "rgb(78, 46, 26)",
		lighterRing: "rgb(138, 90, 51)",
		darkerRing: "rgb(122, 74, 42)",
	};
	const BROWNS = `(() => {
	  const fill = selector => getComputedStyle(document.querySelector(selector)).fill;
	  return {bark:fill('.stump-bark'),lighterRing:fill('.stump-wood'),darkerRing:fill('.stump-wood-dark')};
	})()`;

	let page;
	test.describe("The stump on the table", () => {
		test.beforeAll(async () => {
			page = await loadPreviewPage(process.env.FOREST_BROWSER_PORT);
		});
		test.afterAll(async () => {
			await page?.close();
		});
		test("fills the table from its top to its foot and across its width on a desktop", async () => {
			await openTable(page, LAST_CARD_TABLE, ...DESKTOP);
			const { table, stump } = await page.js(BOXES);
			assert.ok(
				Math.abs(stump.top - table.top) <= ROUNDING,
				"the stump begins at " + stump.top + ", the table at " + table.top,
			);
			assert.ok(
				Math.abs(stump.height - table.height) <= ROUNDING,
				"the stump is " + stump.height + " tall, the table " + table.height,
			);
			assert.ok(Math.abs(stump.width - DESKTOP[0]) <= ROUNDING);
		});
		test("keeps the earlier build's browns: the bark, and the two tones of its rings", async () => {
			await openTable(page, LAST_CARD_TABLE, ...DESKTOP);
			assert.deepEqual(await page.js(BROWNS), EARLIER_BROWNS);
		});
		for (const window of LAPTOPS)
			test(
				"fills the table of a laptop's window of " +
					window.join("x") +
					" as a desktop's does: one model from 1000 px wide",
				async () => {
					await openTable(page, LAST_CARD_TABLE, ...window);
					const { table, stump } = await page.js(BOXES);
					assert.ok(
						Math.abs(stump.top - table.top) <= ROUNDING,
						"the stump begins at " + stump.top + ", the table at " + table.top,
					);
					assert.ok(
						Math.abs(stump.height - table.height) <= ROUNDING,
						"the stump is " + stump.height + " tall, the table " + table.height,
					);
					assert.ok(Math.abs(stump.width - window[0]) <= ROUNDING);
				},
			);
	});
};
