import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { runTableReviewAtWidths } from "../support/table-preview.mjs";

export const prepareReviewTurnLight = ({ shadePattern: caseShadePattern }) => {
	const collect = "?screen=table&game=collect&state=your-turn";
	const spotlight = () => {
		const pool =
			document.querySelector(".action-light") ??
			document.querySelector(".turn-light:not([data-dim])");
		const own = document.querySelector(".turn-light");
		const glow = document.querySelector(".glow");
		const lantern = getComputedStyle(glow);
		return {
			lantern: [
				parseFloat(lantern.width),
				getComputedStyle(glow, "::before").content,
			],
			lanternColor: lantern.backgroundColor,
			shade: getComputedStyle(document.querySelector(".shade-ground")).fill,
			ownDim: own.hasAttribute("data-dim"),
			ownColor: getComputedStyle(own).backgroundColor,
			pool: pool.className,
			color: getComputedStyle(pool).backgroundColor,
			flat:
				getComputedStyle(pool).borderRadius === "50%" &&
				[":before", ":after"].every(
					(pseudo) => getComputedStyle(pool, pseudo).content === "none",
				),
		};
	};

	const registerReviewTurnLight = () => {
		test.describe("Cloud Forest turn light", () => {
			const atWidths = runTableReviewAtWidths();
			test(
				"lights the hand a Collect press is wanted on, and the deck while its refill is owed, with one flat ellipse in one colour (the light is the same at every place, )",
				atWidths(async (width, { open, read }) => {
					for (const [query, isRefill] of [
						[collect, false],
						[`${collect}&seats=2`, false],
						[`${collect}&seats=3`, false],
						["?screen=table&game=collect&state=must-draw", true],
					]) {
						await open(query, width);
						const {
							lantern,
							lanternColor,
							shade,
							color,
							pool,
							flat,
							ownDim,
							ownColor,
						} = await read(spotlight);
						assert.deepEqual(
							lantern,
							[190, "none"],
							"the lantern is one ellipse",
						);
						assert.match(shade, caseShadePattern);
						assert.equal(
							color,
							lanternColor,
							`${query} the pool wears the lantern's colour`,
						);
						assert.equal(
							pool,
							isRefill ? "action-light" : "turn-light",
							`${query} the lit pool`,
						);
						assert.ok(flat, `${query} has a flat ellipse`);
						assert.equal(ownDim, isRefill, `${query} the mover's own pool`);
						if (isRefill) assert.equal(ownColor, "rgba(0, 0, 0, 0)", query);
					}
				}),
			);
		});
	};
	return { registerReviewTurnLight };
};
