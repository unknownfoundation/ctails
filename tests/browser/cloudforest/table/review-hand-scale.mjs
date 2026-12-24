import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { runTableReviewAtWidths } from "./table-preview.mjs";
import { tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";

const WIDTHS = [360, 1440];
const PHONE = WIDTHS[0];
const DESKTOP = WIDTHS[1];
const TOLERANCE = 1;
const near = (actual, expected, tolerance = TOLERANCE) =>
	Math.abs(actual - expected) <= tolerance;
const rows = (selector) => {
	return [...document.querySelectorAll(selector)].map((element) =>
		element.getBoundingClientRect().toJSON(),
	);
};
const collect = "?game=collect&state=ready";

export const registerReviewHandScale = () => {
	test.describe("Cloud Forest review mends", () => {
		const atWidths = runTableReviewAtWidths();
		test(
			"FM.15 makes the acting hand larger than the stock and waiting faces",
			atWidths(async (width, { page, open, read }) => {
				await open("?state=choose&turn=2", width);
				const sizes = await page.js(
					`['.seat.is-turn .hand .card','.seat:not(.is-turn) .hand .card','.pile-stack','.heap .stack .card-back'].map(selector=>document.querySelector(selector)?.offsetWidth)`,
				);
				assert.ok(
					sizes[2] > 0 &&
						sizes[0] > sizes[2] &&
						(width === PHONE || sizes[0] > sizes[1]),
					JSON.stringify(sizes),
				);
				// the hand in turn is a tenth larger than a waiting hand where that larger row fits its lane
				if (width === DESKTOP)
					assert.ok(
						near(sizes[1] * tableLayout.turnCardShare, sizes[0]),
						JSON.stringify(sizes),
					);
				else {
					const stacks = await read(rows, ".heap .pile-stack, .heap .stack");
					assert.equal(stacks.length, 2);
					assert.ok(
						stacks.every((stack) => stack.left >= 0 && stack.right <= width),
					);
				}
				await open("?state=joker-ready", width);
				const joker = await page.js(
					"document.querySelector('.seat.is-turn .hand .card[data-suit=joker]')?.offsetWidth",
				);
				const [pile] = await read(rows, ".heap .pile-stack");
				assert.ok(
					joker > pile.width,
					"the offered joker is larger than the pile",
				);
				await open(collect, width);
				const [acting, waiting] = await page.js(
					"['.seat.is-turn .hand .card','.seat:not(.is-turn) .hand .card'].map(selector=>document.querySelector(selector).offsetWidth)",
				);
				if (width === 360) assert.equal(acting, 96);
				else
					assert.ok(
						near(acting, waiting) ||
							near(acting, waiting * tableLayout.turnCardShare),
						acting + " against " + waiting,
					);
			}),
		);
	});
};
