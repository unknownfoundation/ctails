// Usage:
// A card laid by hand keeps a small steady tilt fixed by the card: the same card lies the same way on every render, and a
// hand's cards do not all lie alike.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateLaidTiltShare } from "../../../../../../../src/cloudforest/features/table/engine/layout/laid-tilt.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { TALL as desktopLayoutTall } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";

const MOST_TILT_SHARE = 1;
const CARDS_IN_A_DECK = 60;
const FEWEST_DIFFERENT_TILTS = 12;
const cardIds = Array.from(
	{ length: CARDS_IN_A_DECK },
	(_, index) => `made-up-area:card-${index}`,
);

describe("The tilt of a laid card", () => {
	it("is the same on every render of the same card", () => {
		for (const id of cardIds)
			assert.equal(calculateLaidTiltShare(id), calculateLaidTiltShare(id), id);
	});
	it("depends on the card alone, never on the order the cards are asked in", () => {
		const forward = cardIds.map(calculateLaidTiltShare);
		const backward = [...cardIds]
			.reverse()
			.map(calculateLaidTiltShare)
			.reverse();
		assert.deepEqual(backward, forward);
	});
	it("is a share of the most tilt a card takes, from the one side to the other and never beyond", () => {
		assert.equal(cardIds.length, CARDS_IN_A_DECK);
		for (const id of cardIds) {
			const share = calculateLaidTiltShare(id);
			assert.ok(
				Number.isFinite(share) && Math.abs(share) <= MOST_TILT_SHARE,
				`${id} lies at ${share}`,
			);
		}
	});
	it("differs from card to card, leaning both ways, so a hand is not laid by a ruler", () => {
		const shares = cardIds.map(calculateLaidTiltShare);
		assert.ok(
			new Set(shares).size >= FEWEST_DIFFERENT_TILTS,
			`only ${new Set(shares).size} different tilts in a deck`,
		);
		assert.ok(
			shares.some((share) => share < 0) && shares.some((share) => share > 0),
			"every card leans the same way",
		);
	});
});

{
	const TALL = desktopLayoutTall;

	describe("The tilt of a hand", () => {
		const ids = ["oak", "fir", "birch", "elm", "ash", "maple"];
		const published = [
			[0.548, 0.822, 0],
			[-0.52, -0.78, 0],
			[0.344, 0.516, 0],
			[-0.042, -0.063, 0],
			[0.924, 1.386, 0],
			[0.416, 0.624, 0],
		];
		const layout = (turn, marks) =>
			calculateTableLayout(config, {
				game: "last-card",
				box: TALL,
				seatCount: 4,
				turn,
				counts: [6, 6, 6, 6],
				hands: [ids, ids, ids, ids],
				marks,
			});
		const poseValues = ({ rotate, dx, dy }) =>
			[rotate, dx, dy].map((value) => Number(value.toFixed(9)));

		it("keeps the published poses in loose acting and waiting hands, with the anchored card straight", () => {
			const loose = ids.map(() => [{ x: 4, y: 4, width: 18, height: 28 }]);
			for (const turn of [1, 3]) {
				const { seats } = layout(turn, [loose, loose, loose, loose]);
				assert.deepEqual(seats[1].row.poses.map(poseValues), [
					[0, 0, 0],
					...published.slice(1),
				]);
				assert.deepEqual(seats[3].row.poses.map(poseValues), [
					...published.slice(0, -1),
					[0, 0, 0],
				]);
			}
		});

		it("eases only the card that leans over its neighbour’s mark", () => {
			const loose = ids.map(() => [{ x: 4, y: 4, width: 18, height: 28 }]);
			// The first mark ends just inside the step; the second card leans left over it.
			const tight = [
				[{ x: 9, y: 9, width: 27, height: 24 }],
				...loose.slice(1),
			];
			const { seats } = layout(2, [tight, loose, loose, loose]);
			const [anchor, covering, ...rest] = seats[0].row.poses.map(poseValues);
			assert.deepEqual(anchor, [0, 0, 0]);
			assert.ok(
				covering[0] > published[1][0] && covering[0] < 0,
				JSON.stringify(covering),
			);
			assert.deepEqual(rest, published.slice(2));
		});
	});
}
