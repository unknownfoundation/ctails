// The occupied seats keep the target they selected throughout a Ladder game.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { startGame } from "./live-table.mjs";
import { registerReviewRungs } from "./review-rungs.mjs";

test.describe("The rung under a Ladder plate", () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	for (const width of [360, 1024, 1440])
		for (const target of [5, 10, 15]) {
			test(
				"shows all four starting rungs at " +
					width +
					" and the target of " +
					target,
				async () => {
					await startGame(page, {
						game: "ladder",
						width,
						height: 900,
						length: target,
						seats: 4,
					});
					const bars =
						await page.js(`[...document.querySelectorAll('.seat:not([hidden])')].map(seat=>{
        const bar=seat.querySelector('progress'),portrait=seat.querySelector('.portrait').getBoundingClientRect();
        const plate=seat.querySelector('.plate').getBoundingClientRect(),r=bar.getBoundingClientRect();
        const centre=(r.left+r.right)/2,plateCentre=(plate.left+plate.right)/2;
        return {value:bar.value,max:bar.max,shown:bar.checkVisibility() && r.width>0 && r.height>0,
          aligned:Math.abs(centre-plateCentre)<=1,shortened:Math.abs(r.width-plate.width*0.8)<=1,portrait:portrait.width>=24};
      })`);
					assert.deepEqual(
						bars,
						Array(4).fill({
							value: 0,
							max: target,
							shown: true,
							aligned: true,
							shortened: true,
							portrait: true,
						}),
					);
					assert.equal(
						await page.js("document.documentElement.scrollWidth>innerWidth"),
						false,
					);
				},
			);
		}
});
registerReviewRungs();
