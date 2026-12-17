import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { runTableReviewAtWidths } from "./table-preview.mjs";
import { setHandCount } from "./table-page.mjs";

const TOLERANCE = 1;
const near = (actual, expected, tolerance = TOLERANCE) =>
	Math.abs(actual - expected) <= tolerance;
const handGeometry = () => {
	const hand = document.querySelector(".seat.is-turn .hand");
	const faces = [...hand.querySelectorAll(":scope > li")];
	const clip = hand.getBoundingClientRect();
	const corners = faces.map((face) => {
		const box = face.querySelector(".corner").getBoundingClientRect();
		const x = box.left + box.width / 2,
			y = box.top + box.height / 2;
		return document.elementFromPoint(x, y)?.closest("li") === face;
	});
	const canScroll =
		getComputedStyle(hand).overflowX === "auto" &&
		hand.scrollWidth > hand.clientWidth;
	return {
		scroll: canScroll,
		width: clip.width,
		face: faces[0].querySelector(".card").offsetWidth,
		step:
			faces[1].getBoundingClientRect().left -
			faces[0].getBoundingClientRect().left,
		tilted: faces.some(
			(face) => !["0deg", "none"].includes(getComputedStyle(face).rotate),
		),
		corners,
	};
};

export const registerReviewHandOverlap = () => {
	test.describe("Cloud Forest review mends", () => {
		const atWidths = runTableReviewAtWidths();
		test(
			"FM.16 overlaps six cards before the Last card rail scrolls",
			atWidths(async (width, { page, open, read }) => {
				await open("?state=choose&seats=2", width);
				await setHandCount(page, { seat: "turn", count: 6, playable: true });
				const hand = await read(handGeometry);
				assert.ok(
					!hand.scroll &&
						(width === 1440
							? hand.tilted &&
								hand.step < hand.face &&
								hand.corners.every(Boolean)
							: near(hand.width, 336) && near(hand.step, 40)),
					JSON.stringify(hand),
				);
				for (const count of [3, 4, 11, 12]) {
					await setHandCount(page, { seat: "turn", count, playable: true });
					const lane = await read(handGeometry);
					// the hand scrolls only past the least step of its lane, which is one lane at every seat: eleven cards are past it at both widths
					assert.equal(lane.scroll, count >= 11, JSON.stringify(lane));
					const focus = await page.js(`(async () => {
        const hand=document.querySelector('.seat.is-turn .hand');
        const cards=[...hand.querySelectorAll('.pick:enabled')];
        const focused=[];
        for (const card of [cards[0],cards.at(-1)]) {
          card.focus();
          await new Promise(resolve=>requestAnimationFrame(resolve));
          const face=card.getBoundingClientRect();
          const corner=card.querySelector('.corner').getBoundingClientRect();
          const hit=document.elementFromPoint(corner.left+corner.width/2,corner.top+corner.height/2);
          focused.push({reached:document.activeElement===card && card.contains(hit),inside:face.left>=0 && face.right<=innerWidth});
        }
        return focused;
      })()`);
					assert.deepEqual(
						focus,
						[
							{ reached: true, inside: true },
							{ reached: true, inside: true },
						],
						"the focus reaches both faces at " +
							width +
							" with " +
							count +
							" cards",
					);
					if (!lane.scroll)
						assert.ok(lane.corners.every(Boolean), JSON.stringify(lane));
				}
			}),
		);
	});
};
