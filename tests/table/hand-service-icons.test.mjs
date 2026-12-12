// Service artwork shares the acting Collect plate's scale and leaves the corner tab clear.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1024, 1440];
const TOLERANCE = 1;
const TURN_ICON = '.seat.is-turn .hand .card [data-caption="service"] img';

function measureHand() {
	const seat = document.querySelector(".seat.is-turn");
	const profile = seat.querySelector(".collect-aim img");
	const profileSize = profile
		? [profile.offsetWidth, profile.offsetHeight]
		: null;
	const hand = [...seat.querySelectorAll(".hand .card")].map((card) => {
		const icon = card.querySelector('[data-caption="service"] img');
		const corner = card.querySelector(".corner").getBoundingClientRect();
		const bounds = icon?.getBoundingClientRect();
		const frame = icon && getComputedStyle(icon.parentElement);
		return {
			icon: icon ? [icon.offsetWidth, icon.offsetHeight] : null,
			frame: frame && {
				radius: frame.borderRadius,
				padding: [
					frame.paddingTop,
					frame.paddingRight,
					frame.paddingBottom,
					frame.paddingLeft,
				],
				colour: frame.backgroundColor,
			},
			rim: card.getBoundingClientRect().toJSON(),
			corner: corner.toJSON(),
			hasRank: Boolean(card.querySelector(".corner .rk")),
			hasSuit: Boolean(card.querySelector(".corner .sign")),
			clearance: bounds ? bounds.top - corner.bottom : null,
		};
	});
	const waiting = [
		...document.querySelectorAll(
			'.seat:not(.is-turn) .hand .card [data-caption="service"] img',
		),
	].map((icon) => icon.offsetWidth);
	return { profileSize, hand, waiting };
}

let page;
describe("Service icons on the Forest table", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of WIDTHS) {
		it(
			"matches Collect card artwork to the acting profile at " + width,
			async () => {
				await openTable(page, "?game=collect&state=ready", width);
				const measured = await page.js(`(${measureHand})()`);
				assert.ok(
					measured.profileSize?.every((size) => size > 0),
					JSON.stringify(measured),
				);
				assert.equal(measured.hand.length, 6);
				for (const face of measured.hand) {
					assert.deepEqual(face.icon, measured.profileSize);
					assert.deepEqual(face.frame, {
						radius: "6px",
						padding: ["2px", "2px", "2px", "2px"],
						colour: "rgb(251, 246, 234)",
					});
					assert.ok(
						face.hasRank && face.hasSuit && face.clearance >= 0,
						JSON.stringify(face),
					);
				}
				assert.ok(
					measured.waiting.some((size) => size > 0),
					"there is artwork in the waiting hands",
				);
				await page.js(
					`document.querySelector(${JSON.stringify(TURN_ICON)}).style.inlineSize='1px'`,
				);
				const planted = await page.js(`(${measureHand})()`);
				assert.equal(planted.hand[0].icon[0], 1);
				assert.notDeepEqual(planted.hand[0].icon, planted.profileSize);
				assert.deepEqual(planted.waiting, measured.waiting);
			},
		);
		it(
			"keeps Last card ranks and suit signs without adding service artwork at " +
				width,
			async () => {
				await openTable(page, "?state=choose", width);
				const measured = await page.js(`(${measureHand})()`);
				assert.equal(measured.profileSize, null);
				assert.deepEqual(measured.waiting, []);
				assert.equal(measured.hand.length, 6);
				for (const { icon, rim, corner, hasRank } of measured.hand) {
					assert.equal(icon, null);
					assert.ok(
						hasRank &&
							corner.width > 0 &&
							corner.left >= rim.left - TOLERANCE &&
							corner.right <= rim.right + TOLERANCE,
					);
				}
			},
		);
	}
});
