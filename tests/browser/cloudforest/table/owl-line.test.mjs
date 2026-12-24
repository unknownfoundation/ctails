// Open the owl's speech through its own button and inspect the portrait and address at phone width.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "../../shared/register-case.mjs";
import { loadPreviewPage } from "../../shared/load-preview-page.mjs";
import { openTable } from "./table-page.mjs";

const PHONE = 360;
const BUBBLE = ".table-speech .owl-line";

test("the owl addresses the acting seat with a portrait and capitalised words at 360", async () => {
	const page = await loadPreviewPage(process.env.FOREST_BROWSER_PORT);
	try {
		await openTable(page, "?game=collect&state=ready", PHONE);
		assert.ok(await page.press("document.querySelector('.creature-owl')"));
		const measured = await page.js(`(() => {
      const line=document.querySelector(${JSON.stringify(BUBBLE)});
      const portrait=line.firstElementChild;
      const words=portrait.nextElementSibling;
      const image=portrait.getBoundingClientRect();
      const text=words.getBoundingClientRect();
      const seat=document.querySelector('.seat.is-turn .plate img');
      return { portrait:portrait.localName, words:words.textContent.trim(), image:image.width,
        sameSeat:portrait.src===seat.src, clear:text.left>=image.right,
        opens:parseFloat(getComputedStyle(line.closest('.table-speech')).opacity)>0 };
    })()`);
		assert.equal(measured.portrait, "img");
		assert.match(measured.words, /^[A-Z]/);
		assert.doesNotMatch(measured.words, /,/);
		assert.ok(
			measured.image > 0 &&
				measured.sameSeat &&
				measured.clear &&
				measured.opens,
			JSON.stringify(measured),
		);
		const folder = process.env.FOREST_ROUND_TWO_FRAMES;
		if (folder) {
			mkdirSync(folder, { recursive: true });
			writeFileSync(join(folder, "owl-collect-360.png"), await page.frame());
		}
		assert.deepEqual(page.errors(), []);
	} finally {
		await page.close();
	}
});
