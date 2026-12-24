import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTableReview } from "./table-preview.mjs";
import { formatTableClock } from "../../../../src/cloudforest/features/ending/views/ending-clock.mjs";

const WIDTHS = [360, 1440];
const END = "?screen=end";
const ENDINGS = [END, END + "&seats=3", END + "&seats=2", END + "&game=flash"];

export const registerResultTime = () => {
	test.describe("Cloud Forest review mends for cards and results", () => {
		const { open, read } = openTableReview();
		test("FM.27 puts static elapsed time after the game name and above the standings", async () => {
			for (const width of WIDTHS)
				for (const query of ENDINGS) {
					await open(query, width);
					const time = await read(() => {
						const clock = document.querySelector(".end-time"),
							name = document.querySelector(".end-game");
						return {
							header:
								clock.closest(".end-heading") === name.closest(".end-heading"),
							order: !!(
								name.compareDocumentPosition(clock) &
								Node.DOCUMENT_POSITION_FOLLOWING
							),
							above:
								clock.getBoundingClientRect().bottom <=
								document.querySelector(".end-places").getBoundingClientRect()
									.top,
							text: clock.textContent,
							animations: clock.getAnimations({ subtree: true }).length,
							seatTimes: [...document.querySelectorAll(".end-seat")].every(
								(seat) =>
									/\bin turns\b/i.test(
										seat.querySelector(".end-seat-time").textContent,
									),
							),
						};
					});
					assert.ok(
						time.header && time.order && time.above,
						JSON.stringify(time),
					);
					assert.match(time.text, /\b\d+:\d\d\b/);
					assert.equal(time.animations, 0);
					assert.ok(time.seatTimes);
				}
			assert.equal(formatTableClock(3599000), "59:59");
			assert.equal(formatTableClock(3661000), "1:01:01");
		});
	});
};
