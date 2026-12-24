import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTableReview } from "./table-preview.mjs";
import { tableWithSeats } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const SEAT_COUNTS = [2, 3, 4];

const assertVisibleRungs = (scores, width, seats, state) => {
	// the plate names the rung and the table's target: "Rung N of T"
	assert.deepEqual(
		scores.map(([score]) => score?.replace(/ of \d+$/, "")),
		scores.map(([, rung]) => "Rung " + rung),
		width + " " + seats + " " + state,
	);
	assert.ok(
		scores.every(([score]) => /^Rung \d+ of \d+$/.test(score)),
		width + " " + seats + " " + state,
	);
	assert.ok(scores.length);
	if (state === "choose")
		assert.ok(scores.every(([score]) => score.startsWith("Rung 0 of ")));
};

export const registerReviewRungs = () => {
	test.describe("Cloud Forest review mends for cards and results", () => {
		const { open, read } = openTableReview();
		test("FM.20 matches each visible rung to its progress bar", async () => {
			for (const width of WIDTHS)
				for (const seats of SEAT_COUNTS) {
					for (const state of ["choose", "up", "down"]) {
						const query = "?game=ladder&state=" + state;
						await open(
							seats === 4 && state !== "choose"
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
						assertVisibleRungs(scores, width, seats, state);
					}
				}
		});
	});
};
