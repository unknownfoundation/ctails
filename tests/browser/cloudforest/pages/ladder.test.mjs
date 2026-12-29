// The occupied seats keep the target they selected throughout a Ladder game.
import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import {
	openTablePreview,
	openTableReview,
} from "../support/table-preview.mjs";
import { startGame } from "../support/live-table.mjs";
import { tableWithSeats } from "../support/table-page.mjs";

const RUNG_PATTERN = /^Rung \d+ of \d+$/;

const SCORE_PATTERN = / of \d+$/;

test.describe("The rung under a Ladder plate", () => {
	let page;
	openTablePreview((preview) => {
		page = preview;
	});
	const createShowsAllFourStartingRungsTargetCase =
		({ width, target }) =>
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
		};
	for (const width of [360, 1024, 1440])
		for (const target of [5, 10, 15]) {
			test(
				"shows all four starting rungs at " +
					width +
					" and the target of " +
					target,
				createShowsAllFourStartingRungsTargetCase({ width, target }),
			);
		}
});

const WIDTHS = [360, 1440];

const SEAT_COUNTS = [2, 3, 4];

const assertVisibleRungs = ({ scores, width, seats, state }) => {
	// the plate names the rung and the table's target: "Rung N of T"
	assert.deepEqual(
		scores.map(([score]) => score?.replace(SCORE_PATTERN, "")),
		scores.map(([, rung]) => `Rung ${rung}`),
		`${width} ${seats} ${state}`,
	);
	assert.ok(
		scores.every(([score]) => RUNG_PATTERN.test(score)),
		`${width} ${seats} ${state}`,
	);
	assert.ok(scores.length);
	if (state === "your-turn")
		assert.ok(scores.every(([score]) => score.startsWith("Rung 0 of ")));
};

const registerReviewRungs = () => {
	test.describe("Cloud Forest Ladder progress", () => {
		const { open, read } = openTableReview();
		test("matches each visible rung to its progress bar", async () => {
			for (const width of WIDTHS)
				for (const seats of SEAT_COUNTS) {
					for (const state of ["your-turn", "rung-up", "rung-down"]) {
						const query = `?screen=table&game=ladder&state=${state}`;
						await open(
							seats === 4 && state === "rung-up"
								? query
								: tableWithSeats(query, seats),
							width,
						);
						const scores = await read(() => {
							return [
								...document.querySelectorAll(".seat:not([hidden]) .score"),
							]
								.filter((score) => score.closest(".plate").checkVisibility())
								.map((score) => [
									score.checkVisibility() ? score.textContent : null,
									score.closest(".plate").querySelector("progress").value,
								]);
						});
						assertVisibleRungs({ scores, width, seats, state });
					}
				}
		});
	});
};

registerReviewRungs();
