// Usage:
// The stump's box on a desktop is the earlier build's: the table's whole box, from behind the head to the foot, and its browns are the earlier build's.
import { test } from "../../shared/support/register-case.mjs";
import assert from "node:assert/strict";
import { openTable } from "../support/table-page.mjs";
import { loadPreviewPage } from "../../shared/support/load-preview-page.mjs";

const registerStumpObservations = () => {
	const LAST_CARD_TABLE = "?screen=table&game=last-card&state=your-turn";
	const DESKTOP = [1440, 900];
	const LAPTOPS = [
		[1280, 720],
		[1024, 768],
	];
	const coordinateRounding = 1;
	const measuredBoxes = `(() => {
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

	let activePage;
	const assertStumpFillsTable = async (width) => {
		const { table, stump } = await activePage.js(measuredBoxes);
		assert.ok(
			Math.abs(stump.top - table.top) <= coordinateRounding,
			`the stump begins at ${stump.top}, the table at ${table.top}`,
		);
		assert.ok(
			Math.abs(stump.height - table.height) <= coordinateRounding,
			`the stump is ${stump.height} tall, the table ${table.height}`,
		);
		assert.ok(Math.abs(stump.width - width) <= coordinateRounding);
	};

	test.describe("The stump on the table", () => {
		test.beforeAll(async () => {
			activePage = await loadPreviewPage(process.env.FOREST_BROWSER_PORT);
		});
		test.afterAll(async () => {
			await activePage?.close();
		});
		test("fills the table from its top to its foot and across its width on a desktop", async () => {
			await openTable({
				page: activePage,
				query: LAST_CARD_TABLE,
				width: DESKTOP[0],
				height: DESKTOP[1],
			});
			await assertStumpFillsTable(DESKTOP[0]);
		});
		test("keeps the earlier build's browns: the bark, and the two tones of its rings", async () => {
			await openTable({
				page: activePage,
				query: LAST_CARD_TABLE,
				width: DESKTOP[0],
				height: DESKTOP[1],
			});
			assert.deepEqual(await activePage.js(BROWNS), EARLIER_BROWNS);
		});
		const createFillsTableLaptopSWindowDesktopCase =
			({ window }) =>
			async () => {
				await openTable({
					page: activePage,
					query: LAST_CARD_TABLE,
					width: window[0],
					height: window[1],
				});
				await assertStumpFillsTable(window[0]);
			};
		for (const window of LAPTOPS)
			test(
				"fills the table of a laptop's window of " +
					window.join("x") +
					" as a desktop's does: one model from 1024 px wide",
				createFillsTableLaptopSWindowDesktopCase({ window }),
			);
	});
};

export { registerStumpObservations };
