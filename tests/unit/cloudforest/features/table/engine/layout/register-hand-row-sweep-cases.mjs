import {
	TALL as desktopLayoutTall,
	LOW as desktopLayoutLow,
	LAPTOP as desktopLayoutLaptop,
	BOXES as desktopLayoutBoxes,
	SEAT_COUNTS as desktopLayoutSeatCounts,
	GAMES_WITH_HANDS as desktopLayoutGamesWithHands,
	turnLayout as desktopLayoutTurnLayout,
	overlaps as desktopLayoutOverlaps,
	barkOf as desktopLayoutBarkOf,
	isOnBark as desktopLayoutIsOnBark,
	rowCards as desktopLayoutRowCards,
	handCases as desktopLayoutHandCases,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";

export const registerHandRowSweepCases = ({
	registerLaysHandTurnLiesWaitingCases,
	registerLieOneRowClearOtherCases,
	registerClosesHandRestingStepTowardsCases,
}) => {
	{
		const TALL = desktopLayoutTall,
			LOW = desktopLayoutLow,
			LAPTOP = desktopLayoutLaptop,
			BOXES = desktopLayoutBoxes,
			SEAT_COUNTS = desktopLayoutSeatCounts,
			GAMES_WITH_HANDS = desktopLayoutGamesWithHands,
			turnLayout = desktopLayoutTurnLayout,
			overlaps = desktopLayoutOverlaps,
			barkOf = desktopLayoutBarkOf,
			isOnBark = desktopLayoutIsOnBark,
			rowCards = desktopLayoutRowCards,
			handCases = desktopLayoutHandCases;

		describe("The hands", () => {
			registerLaysHandTurnLiesWaitingCases({ turnLayout, tall: TALL });

			registerLieOneRowClearOtherCases({
				handCases,
				boxes: BOXES,
				turnLayout,
				barkOf,
				overlaps,
				isOnBark,
				rowCards,
			});
			registerClosesHandRestingStepTowardsCases({
				gamesWithHands: GAMES_WITH_HANDS,
				boxes: BOXES,
				turnLayout,
				tall: TALL,
				low: LOW,
			});
			it("stay whole and clear on a table of 1024 wide: the same table, smaller, in every game and count of seats", () => {
				let tables = 0;
				for (const game of [...GAMES_WITH_HANDS.map(([name]) => name), "flash"])
					for (const seatCount of SEAT_COUNTS) {
						const layout = turnLayout({ game, seatCount, box: LAPTOP });
						assert.deepEqual(
							layout.problems,
							[],
							`${game} ${seatCount} seats at 1024`,
						);
						tables++;
					}
				assert.equal(tables, 4 * 3);
			});
		});
	}
};
