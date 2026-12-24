import { describe, it } from "node:test";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	TALL as desktopLayoutTall,
	LOW as desktopLayoutLow,
	BOXES as desktopLayoutBoxes,
	GAMES_WITH_HANDS as desktopLayoutGamesWithHands,
	LARGE_STEP as desktopLayoutLargeStep,
	turnLayout as desktopLayoutTurnLayout,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";

{
	const TALL = desktopLayoutTall,
		LOW = desktopLayoutLow,
		BOXES = desktopLayoutBoxes,
		GAMES_WITH_HANDS = desktopLayoutGamesWithHands,
		LARGE_STEP = desktopLayoutLargeStep,
		turnLayout = desktopLayoutTurnLayout;

	describe("The middle of the table", () => {
		it("reserves the raised lantern and keeps it clear of the top and side hands", () => {
			const { centre, seats, problems } = turnLayout({
				game: "last-card",
				seatCount: 4,
				box: LOW,
				options: {
					turn: 2,
					count: 6,
				},
			});
			const { box, lantern } = centre;
			assert.ok(
				box.y <= lantern.y,
				"the lantern rises out of its reserved box",
			);
			assert.ok(box.y + box.height >= lantern.y + lantern.height);
			for (const { row } of seats) {
				const gap = Math.hypot(
					Math.max(0, box.x - row.x - row.width, row.x - box.x - box.width),
					Math.max(0, box.y - row.y - row.height, row.y - box.y - box.height),
				);
				assert.ok(
					gap >= config.airToMiddle - 1e-9,
					JSON.stringify({ row, box, gap }),
				);
			}
			assert.deepEqual(problems, []);
		});
		it("holds one place whichever seat is in turn and however many cards the hands hold", () => {
			for (const [game, most] of GAMES_WITH_HANDS)
				for (const box of BOXES) {
					const first = turnLayout({ game, seatCount: 4, box }).centre;
					for (const turn of [0, 1, 2, 3])
						for (const count of [1, most]) {
							assert.deepEqual(
								turnLayout({
									game,
									seatCount: 4,
									box,
									options: { turn, count },
								}).centre,
								first,
								game +
									" at " +
									box.width +
									" moved with turn " +
									turn +
									" and " +
									count +
									" cards",
							);
						}
				}
		});
		it("holds the deck and the pile at the waiting face size, the gaps between deck, pile and lantern equal, as wide as the configured clearance at the large step", () => {
			const { centre, cardWidth } = turnLayout({
				game: "last-card",
				seatCount: 4,
				box: TALL,
			});
			assert.equal(cardWidth, LARGE_STEP);
			assert.equal(centre.deck.width, 136 * 0.82);
			assert.equal(centre.pile.width, 136 * 0.82);
			const first = centre.pile.x - (centre.deck.x + centre.deck.width),
				second = centre.lantern.x - (centre.pile.x + centre.pile.width);
			assert.equal(first, Math.round(cardWidth * config.centre.spreadGapShare));
			assert.equal(
				second,
				Math.round(cardWidth * config.centre.spreadGapShare),
			);
		});
		it("holds the full centre gaps when the smaller faces leave the side hand enough room", () => {
			const { centre, cardWidth } = turnLayout({
				game: "last-card",
				seatCount: 3,
				box: TALL,
			});
			assert.equal(cardWidth, LARGE_STEP);
			assert.equal(
				centre.pile.x - (centre.deck.x + centre.deck.width),
				Math.round(cardWidth * config.centre.spreadGapShare),
			);
		});
	});
}

it("gives Ladder a pile, an unobstructed middle and the common owl beside the hands", () => {
	const table = calculateTableLayout(config, {
		game: "ladder",
		box: config.proofBoxes[2],
		seatCount: 4,
		turn: 0,
		counts: [1, 6, 12, 20],
	});
	assert.equal(table.board, null);
	assert.ok(table.centre.pile);
	assert.equal(table.creatures.owl.y, config.creatures.owl.top);
	assert.equal(
		table.box.width - table.creatures.owl.x - table.creatures.owl.width,
		64,
	);
});

it("keeps the solo centre at the place reserved by its table, regardless of the turn hand", () => {
	const input = {
		game: "ladder",
		box: config.proofBoxes[0],
		seatCount: 1,
		turn: 0,
		counts: [1],
	};
	const centre = calculateTableLayout(config, input).centre;
	const preferredGap = structuredClone(config);
	preferredGap.centre.spreadGapShare = 1;
	assert.deepEqual(
		calculateTableLayout(preferredGap, { ...input, counts: [6] }).centre,
		centre,
	);
});
