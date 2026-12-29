import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { openTable } from "../support/table-page.mjs";

export const registerActingHandCases = ({ liveBindings }) => {
	// Usage:
	// The cards of the hand in turn lie as if laid by hand: each keeps a small steady tilt fixed by the card, the same on every render.
	const DESKTOP_WIDTH = 1440;
	const LAST_CARD_TABLE = "?screen=table&game=last-card&state=your-turn";
	const MOST_TILT_IN_DEGREES = 2;
	const ROUNDING_LAID_HAND = 0.001;
	// run in the page: the tilt of each card of the hand in turn, in degrees, by the card's id
	const TILTS = `(() => Object.fromEntries([...document.querySelectorAll('.seat.is-turn .hand > li')].map(li => {
  const angle = getComputedStyle(li).rotate;
  return [li.dataset.card,angle === 'none' ? 0 : parseFloat(angle)];
})))()`;

	const COLLECT_TABLE = "?screen=table&game=collect&state=your-turn";
	// run in the page: whether the corner of each card of the hand in turn is the thing in sight at its own middle, however its neighbours lean
	const cornersInSight = (
		selector,
	) => `(() => [...document.querySelectorAll('.seat.is-turn .hand > li')].map(li => {
  const corner = li.querySelector('${selector}').getBoundingClientRect();
  return document.elementFromPoint(corner.left+corner.width/2,corner.top+corner.height/2)?.closest('li') === li;
}))()`;

	const openShortHand = async (activePage) => {
		await openTable({
			page: activePage,
			query: LAST_CARD_TABLE,
			width: DESKTOP_WIDTH,
		});
		await activePage.js(`[...document.querySelectorAll('.seat.is-turn .hand > li:has(.card)')].slice(2)
    .forEach(card=>card.remove()); window.dispatchEvent(new Event('resize'))`);
		await activePage.settle();
	};

	test.describe("The cards of the hand in turn", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		test("each lie with a small tilt of their own, none beyond two degrees and not all alike", async () => {
			await openShortHand(liveBindings.page);
			const tilts = Object.values(await liveBindings.page.js(TILTS));
			assert.equal(tilts.length, 2, "two cards in the short hand");
			for (const tilt of tilts)
				assert.ok(
					Math.abs(tilt) <= MOST_TILT_IN_DEGREES + ROUNDING_LAID_HAND,
					`a card lies at ${tilt} degrees`,
				);
			assert.ok(
				tilts.some((tilt) => Math.abs(tilt) > ROUNDING_LAID_HAND),
				"every card lies flat",
			);
			assert.ok(
				new Set(tilts.map((tilt) => tilt.toFixed(3))).size > 1,
				`every card lies alike: ${tilts}`,
			);
		});
		test("keeps all six Last card corners reachable in the overlap range", async () => {
			await openTable({
				page: liveBindings.page,
				query: `${LAST_CARD_TABLE}&seats=2`,
				width: DESKTOP_WIDTH,
			});
			await liveBindings.page.settle();
			const tilts = Object.values(await liveBindings.page.js(TILTS));
			assert.equal(tilts.length, 6, "the full deal is laid out");
			assert.ok(
				tilts.some((tilt) => Math.abs(tilt) > ROUNDING_LAID_HAND),
				"the overlapping cards have a small tilt",
			);
			const rail = await liveBindings.page.js(`(() => {
      const hand = document.querySelector('.seat.is-turn .hand');
      return {scrolls:getComputedStyle(hand).overflowX==='auto' && hand.scrollWidth>hand.clientWidth,
        tops:[...hand.querySelectorAll('li .card')].map(card=>card.getBoundingClientRect().top)};
    })()`);
			assert.equal(rail.scrolls, false, "six cards fit before the rail");
			assert.deepEqual(
				await liveBindings.page.js(cornersInSight(".corner")),
				Array(6).fill(true),
			);
			assert.equal(rail.tops.length, 6);
			assert.ok(
				Math.max(...rail.tops) - Math.min(...rail.tops) <= 6,
				"all six tilted cards share one row",
			);
		});
		test("keep every card's corner in sight, however two neighbours lean, in the largest hand of Collect", async () => {
			await openTable({
				page: liveBindings.page,
				query: COLLECT_TABLE,
				width: DESKTOP_WIDTH,
			});
			await liveBindings.page.settle();
			const corners = await liveBindings.page.js(
				cornersInSight(".corner .rank"),
			);
			assert.ok(corners.length >= 2, "cards to compare");
			assert.deepEqual(
				corners.filter((isInSight) => !isInSight),
				[],
				`a corner is covered by a neighbour: ${corners}`,
			);
		});
		test("keep the same tilt on every render: the same card lies the same way when the table is opened again", async () => {
			await openShortHand(liveBindings.page);
			const first = await liveBindings.page.js(TILTS);
			await openShortHand(liveBindings.page);
			assert.ok(
				Object.values(first).some(
					(tilt) => Math.abs(tilt) > ROUNDING_LAID_HAND,
				),
				"every card lies flat",
			);
			assert.deepEqual(await liveBindings.page.js(TILTS), first);
		});
	});
	return { lastCardTable: LAST_CARD_TABLE };
};
