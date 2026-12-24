// A window locks page scrolling without changing the layout width of the content behind it.
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { browser, sleep } from "../support/browser-session.mjs";
import {
	builtAddress,
	DESKTOP,
	PORT,
} from "../support/look/catalogue-page.mjs";
import { openPreviewFixture } from "../support/preview-fixture.mjs";

const PRODUCTS = ["cloudsoup", "cloudballoon", "cloudforest", "cloudsunset"];
const ROUNDING = 1;
const WINDOW_SETTLE = 350;
const readPage = `(()=>{
  const root=document.documentElement;
  const content=[...document.querySelector('main').children].find(element=>element.checkVisibility() && element.offsetWidth>1 && element.offsetHeight>1);
  const rect=content.getBoundingClientRect();
  return {viewport:innerWidth,space:innerWidth-root.clientWidth,overflow:root.scrollHeight-innerHeight,
    width:document.body.getBoundingClientRect().width,box:[rect.left+scrollX,rect.top+scrollY,rect.width,rect.height],
    locked:getComputedStyle(root).overflowY==='hidden',open:Boolean(document.querySelector('dialog:modal,[data-window-open]'))};
})()`;

let page;
test.describe("A family window reserves the page scrollbar", () => {
	openPreviewFixture(
		() => browser(PORT, { steady: true, hideScrollbars: false }),
		(preview) => {
			page = preview;
		},
	);
	const createKeepsFirstContentPlaceThroughWindowCase =
		({ product }) =>
		async () => {
			const forest = product === "cloudforest";
			const loaded = await page.load(
				builtAddress(
					product,
					forest ? "index.html?state=choose" : "index.html",
				),
				DESKTOP,
			);
			assert.ok(loaded);
			await page.settle();
			const first = await page.js(readPage);
			assert.ok(
				first.space > 0 && first.overflow > 0,
				`a classic scrollbar occupies room: ${JSON.stringify(first)}`,
			);
			assert.equal(first.open, false);
			assert.ok(
				await page.press(
					"document.querySelector(" +
						JSON.stringify(forest ? "#pause" : ".about-open") +
						")",
				),
				"the window opener is pressed",
			);
			await sleep(WINDOW_SETTLE);
			const during = await page.js(readPage);
			assert.ok(during.open && during.locked, "the window locks scrolling");
			assert.ok(
				await page.press(
					"document.querySelector(" +
						JSON.stringify(
							forest
								? "#cover [data-go=resume]"
								: "dialog:modal .dialog-sheet-actions button",
						) +
						")",
				),
				"the close control is pressed",
			);
			await sleep(WINDOW_SETTLE);
			const last = await page.js(readPage);
			assert.ok(
				!(last.open || last.locked),
				"closing the window restores scrolling",
			);
			assert.deepEqual(page.errors(), []);
			for (const [name, reading] of [
				["open", during],
				["closed", last],
			]) {
				assert.equal(reading.width, first.width, `${name} page width`);
				assert.ok(
					first.box.every(
						(value, index) => Math.abs(value - reading.box[index]) <= ROUNDING,
					),
					`${name} first content box ${first.box} → ${reading.box}`,
				);
			}
			process.stdout.write(
				`${
					product +
					": " +
					first.width +
					" / " +
					during.width +
					" / " +
					last.width +
					" px, first content " +
					first.box
				}\n`,
			);
		};
	for (const product of PRODUCTS)
		test(
			`${product} keeps its first content in place through a window`,
			createKeepsFirstContentPlaceThroughWindowCase({ product }),
		);
	// Forest's home fits a desktop screen: the page the owners saw with an empty strip at its right edge
	test("cloudforest reserves no scrollbar room on a page that does not scroll", async () => {
		await page.load(builtAddress("cloudforest", "index.html"), DESKTOP);
		await page.settle();
		const reading = await page.js(readPage);
		assert.ok(
			reading.overflow <= 0,
			`the page fits the viewport: ${JSON.stringify(reading)}`,
		);
		// the body's own width, since the root's client width reports the whole viewport while a gutter is reserved
		assert.equal(
			reading.width,
			reading.viewport,
			"no empty strip stands where no scrollbar is",
		);
		assert.deepEqual(page.errors(), []);
	});
});
