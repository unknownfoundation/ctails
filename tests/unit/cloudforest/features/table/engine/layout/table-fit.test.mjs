import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../../../../../src/cloudforest/features/table/engine/layout/hand-rows.mjs";
import {
	calculateTableLayout,
	expectedRow as desktopLayoutExpectedRow,
	gap as desktopLayoutGap,
	lay as desktopLayoutLay,
	SEATED_GAMES as desktopLayoutSeatedGames,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../../../../../fixtures/cloudforest/table-proof-boxes.mjs";

{
	const gap = desktopLayoutGap,
		expectedRow = desktopLayoutExpectedRow;

	it("lays a hand of twelve in turn and a waiting top hand of six at the owners’ screen at one card size, the twelve scrolling past the least step", () => {
		const input = {
			game: "last-card",
			box: { width: 1288, height: 607 },
			seatCount: 4,
			turn: 1,
			counts: [6, 12, 6, 6],
		};
		const table = calculateTableLayout(config, input);
		// the waiting top hand of six lies at the common size
		assert.equal(table.seats[2].row.cardWidth, table.waitingWidth);
		assert.ok(
			Math.abs(
				table.seats[1].row.cardWidth -
					expectedRow(table, table.seats[1], 12).cardWidth,
			) < 1e-9,
		);
		const [start, end] = table.seats[1].lane;
		assert.equal(
			table.seats[1].row.isScrolling,
			expectedRow(table, table.seats[1], 12).isScrolling,
		);
		assert.ok(end > start);
		assert.ok(
			table.seats[1].row.step >=
				leastHandStep(config, table.seats[1].row.cardWidth) - 1e-9,
		);
		assert.equal(table.seats[2].row.isScrolling, false);
		assert.ok(
			gap(table.centre.box, table.seats[1].row) >= config.airToMiddle - 1e-6,
		);
		assert.deepEqual(table.problems, []);
		// the size is the largest that keeps the hands' air to the middle: ask for more air than this table has, and it shrinks
		const widerGap = calculateTableLayout(
			{ ...config, airToMiddle: gap(table.centre.box, table.seats[1].row) + 1 },
			input,
		);
		assert.ok(widerGap.seats[1].row.cardWidth < table.seats[1].row.cardWidth);
	});
}

it("counts the owl and the plate bar when equally faulty card widths compete", () => {
	const crowded = structuredClone(config);
	Object.assign(crowded.critters.owl, { top: 160, right: 410 });
	crowded.hand.cardWidth.low = 104;
	crowded.cardSteps = [96];
	const box = { width: 1288, height: 607 };
	// Both sizes leave the same twelve faults across the plain and barred plates.
	// Ignoring the owl and bars gives both zero intersecting area, so the larger size would win.
	const scene = calculateTableLayout(crowded, {
		game: "last-card",
		box,
		seatCount: 2,
		turn: 0,
		counts: [12, 20],
	});
	assert.equal(scene.cardWidth, 96 * (box.width / crowded.designWidth));
	assert.deepEqual(scene.problems, [
		"narrow lane foot",
		"narrow lane top",
		"small hand in turn foot",
		"small hand in turn top",
	]);
});

{
	const SEATED_GAMES = desktopLayoutSeatedGames,
		lay = desktopLayoutLay;

	describe("One standard of cards and hands a screen", () => {
		it("lays every count of seats and every seated game at one card size on a screen", () => {
			for (const box of [
				...proofBoxes,
				{ width: 1920, height: 980 },
				{ width: 1536, height: 740 },
			]) {
				const sizes = new Set(
					SEATED_GAMES.flatMap((game) =>
						[1, 2, 3, 4].map(
							(seatCount) =>
								lay({ game, seatCount, box, turn: -1, count: 6 }).waitingWidth,
						),
					),
				);
				assert.equal(
					sizes.size,
					1,
					`${JSON.stringify(box)}: ${[...sizes].join(", ")}`,
				);
			}
		});

		it("never lays smaller cards on a wider and taller screen than the design screen", () => {
			assert.ok(
				lay({
					game: "last-card",
					seatCount: 4,
					box: { width: 1920, height: 980 },
					turn: -1,
					count: 6,
				}).waitingWidth >=
					lay({
						game: "last-card",
						seatCount: 4,
						box: { width: 1440, height: 847 },
						turn: -1,
						count: 6,
					}).waitingWidth,
			);
		});
	});
}
