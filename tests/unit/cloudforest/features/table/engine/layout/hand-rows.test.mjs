// A hand scrolls at the minimum step so the visible card marks remain readable.

import {
	SEATED_GAMES as desktopLayoutSeatedGames,
	expectedRow as desktopLayoutExpectedRow,
	AXIS_PLACES as desktopLayoutAxisPlaces,
	near as desktopLayoutNear,
	eachTable as desktopLayoutEachTable,
	lay as desktopLayoutLay,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	calculateHandRow,
	calculateLeastHandStep as leastHandStep,
} from "../../../../../../../src/cloudforest/features/table/engine/layout/hand-rows.mjs";
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	tableLayout,
	tableLayout as config,
} from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { combinations } from "../../../../../../support/cloudforest/combinations.mjs";
import { registerHandRowSweepCases } from "./register-hand-row-sweep-cases.mjs";
import {
	checkFitting,
	checkLayout,
	prepareLayout,
	checkOtherLayoutSeatsOtherSeat,
} from "./hand-row-checks.mjs";

const assertHandWidth = ({ seat, layout, count, label }) => {
	if (!seat.lane) return;
	const common = layout.waitingWidth;
	const width = seat.row.cardWidth;
	// the hand in turn is a share larger, every other hand at the common size, whatever the count of its cards
	const size = seat.isTurn ? common * config.turnCardShare : common;
	assert.ok(
		Math.abs(width - size) < 0.5,
		`${label}: a ${seat.at} hand of ${count} at ${Math.round(width)} beside ${Math.round(size)}`,
	);
	if (count > 1) {
		checkFitting({ seat, width, count, label });
	}
};

const registerLaysHandTurnLiesWaitingCases = ({ turnLayout, tall }) => {
	it("lays a hand in turn as it lies waiting, a share larger: at the resting step, never spread apart", () => {
		const { seats } = turnLayout({
			game: "last-card",
			seatCount: 4,
			box: tall,
			options: { turn: 1, count: 2 },
		});
		const row = seats[1].row;
		assert.ok(
			Math.abs(row.cardWidth - 136 * 0.82 * config.turnCardShare) < 1e-9,
		);
		assert.ok(
			Math.abs(row.step - row.cardWidth * config.waitingStepShare) < 0.01,
		);
		assert.equal(row.isScrolling, false);
	});

	it("keeps the smaller waiting face and gathers a waiting hand at one share of its card in every game", () => {
		const { seats } = turnLayout({
			game: "last-card",
			seatCount: 4,
			box: tall,
		});
		const row = seats.find((seat) => seat.at === "top").row;
		assert.equal(row.cardWidth, 136 * 0.82);
		assert.ok(
			Math.abs(row.step - row.cardWidth * config.waitingStepShare) < 0.01,
		);
		for (const game of ["ladder", "last-card"])
			for (const seat of turnLayout({
				game,
				seatCount: 4,
				box: tall,
				options: { count: 5 },
			}).seats.filter((targetSeat) => !targetSeat.isTurn)) {
				assert.ok(
					Math.abs(
						seat.row.step - seat.row.cardWidth * config.waitingStepShare,
					) < 0.01,
					`${game} ${seat.at} gathers its waiting hand`,
				);
				assert.equal(
					seat.row.isScrolling,
					false,
					`${game} ${seat.at}: a waiting hand never scrolls`,
				);
			}
	});

	it("centres the cards of a top or foot seat on its place, with the plate standing clear beside them", () => {
		for (const { game, turn, count } of combinations({
			game: ["last-card", "ladder"],
			turn: [0, 1],
			count: [2, 6, 9],
		})) {
			for (const seat of turnLayout({
				game,
				seatCount: 2,
				box: tall,
				options: { turn, count },
			}).seats) {
				const label =
					game +
					" " +
					seat.at +
					" with " +
					count +
					" cards, seat " +
					turn +
					" in turn";
				if (!seat.row.isScrolling)
					assert.ok(
						Math.abs(seat.row.x + seat.row.width / 2 - seat.anchor.x) < 1,
						`${label}: the cards are not centred`,
					);
				assert.ok(
					seat.plate.x + seat.plate.width + config.plate.gapBeside <=
						seat.row.x + 0.5,
					`${label}: the plate meets the row`,
				);
			}
		}
	});

	it("uses the bark revealed by a smaller card to keep the top Collect hand in sight at 1440", () => {
		const layout = turnLayout({ game: "collect", seatCount: 4, box: tall });
		const { row } = layout.seats.find((seat) => seat.at === "top");
		assert.ok(row.cardWidth >= config.games.collect.hand.stackedCardWidth);
		assert.ok(row.width >= row.cardWidth);
		assert.deepEqual(layout.problems, []);
	});
};

const registerLieOneRowClearOtherCases = ({
	handCases,
	boxes,
	turnLayout,
	barkOf,
	overlaps,
	isOnBark,
	rowCards,
}) => {
	it("lie each in one row clear of the other hands, plates and the middle across the full sweep", () => {
		let rows = 0;
		for (const { game, seatCount, box, turn, count, label } of handCases(
			boxes,
			(most) => Array.from({ length: most }, (_, index) => index + 1),
		)) {
			const { layout, seat, row } = prepareLayout({
				turnLayout,
				game,
				seatCount,
				box,
				turn,
				count,
				barkOf,
				overlaps,
				label,
				isOnBark,
				rowCards,
			});
			checkOtherLayoutSeatsOtherSeat({
				layout,
				seat,
				overlaps,
				row,
				label,
				stepState: {
					get rows() {
						return rows;
					},
					set rows(value) {
						rows = value;
					},
				},
			});
		}
		// 18 counts of cards over the three games, three boxes, and 9 seats in turn over two, three and four seats
		assert.equal(rows, 19 * 3 * 9);
	});
};

const registerClosesHandRestingStepTowardsCases = ({
	gamesWithHands,
	boxes,
	turnLayout,
	tall: inputTall,
	low,
}) => {
	it("closes a hand from the resting step towards the least step as it fills its lane, and scrolls only past that", () => {
		let rows = 0;
		for (const [game, most] of gamesWithHands.filter(
			([name]) => name === "ladder",
		))
			for (const box of boxes)
				for (let count = 2; count <= most; count++) {
					checkLayout({
						turnLayout,
						game,
						box,
						stepState: {
							get count() {
								return count;
							},
							get rows() {
								return rows;
							},
							set rows(value) {
								rows = value;
							},
						},
					});
				}
		assert.equal(rows, 6, "rows in turn examined");
	});
	it("keeps the reference axis hand in its lane from three to twelve cards", () => {
		for (const count of [3, 4, 11, 12]) {
			const { row, lane } = turnLayout({
				game: "last-card",
				seatCount: 2,
				box: inputTall,
				options: { count },
			}).seats[0];
			// a hand shrunk to fit meets the least step exactly, up to rounding, and lies without a scroll
			assert.equal(
				row.isScrolling,
				(lane[1] - lane[0] - row.cardWidth) / (count - 1) <
					leastHandStep(config, row.cardWidth) -
						Number.EPSILON * (lane[1] - lane[0]) * count,
			);
			if (row.isScrolling) continue;
			assert.equal(row.step < row.cardWidth, true);
			assert.ok(row.step > 0, "every card has an exposed edge");
			assert.ok(
				row.x >= lane[0] && row.x + row.width <= lane[1] + 0.001,
				"the full hand stays in the lane",
			);
		}
	});
	it("uses the full acting size at the tall height and a smaller size on low tables and Flash boards", () => {
		assert.equal(
			turnLayout({ game: "last-card", seatCount: 4, box: inputTall }).cardWidth,
			136,
		);
		assert.ok(
			turnLayout({ game: "last-card", seatCount: 4, box: low }).cardWidth <=
				120,
		);
		assert.ok(
			turnLayout({ game: "collect", seatCount: 4, box: inputTall }).cardWidth <=
				136,
		);
		// Collect lays its cards as Last card does, at Last card's sizes
		assert.equal(
			turnLayout({ game: "collect", seatCount: 4, box: low }).cardWidth,
			turnLayout({ game: "last-card", seatCount: 4, box: low }).cardWidth,
		);
		// Flash's board takes the largest card that keeps its own air to the end plates, never above its tall width
		const flash = turnLayout({ game: "flash", seatCount: 4, box: inputTall });
		assert.ok(flash.cardWidth <= config.games.flash.board.cardWidth.tall);
		assert.deepEqual(flash.problems, []);
	});
};

it("keeps the minimum card step when the hand outgrows its lane", () => {
	const fixtureConfig = {
		leastStepShare: 0.25,
		waitingStepShare: 0.5,
		cardHeightShare: 1.5,
	};
	const seat = { lane: [0, 60], at: "top", side: "left", outerLine: 0 };
	const row = calculateHandRow({
		config: fixtureConfig,
		scene: { waitingWidth: 40 },
		seat,
		count: 4,
		isTurn: false,
	});
	assert.deepEqual(
		[row.step, row.width, row.cardWidth, row.isScrolling],
		[10, 60, 40, true],
	);
});

startPageInputs();

it("the three hand games use the same laid tilt under overlap", () => {
	const hands = [["outer", "interior", "last"], ["waiting"]];
	const box = { width: 1440, height: 847 };
	const poses = ["ladder", "collect", "last-card"].map(
		(game) =>
			calculateTableLayout(tableLayout, {
				game,
				box,
				seatCount: 2,
				turn: 0,
				counts: [3, 1],
				hands,
			}).seats[0].row.poses,
	);
	assert.deepEqual(poses[0], poses[1]);
	assert.deepEqual(poses[1], poses[2]);
	assert.equal(poses[0][0].rotate, 0);
	assert.ok(
		Math.abs(poses[0][1].rotate) > 0 && Math.abs(poses[0][1].rotate) <= 2,
	);
});

registerHandRowSweepCases({
	registerLaysHandTurnLiesWaitingCases,
	registerLieOneRowClearOtherCases,
	registerClosesHandRestingStepTowardsCases,
});

{
	const games = desktopLayoutSeatedGames,
		expectedRow = desktopLayoutExpectedRow;

	it("lays the outer card straight and keeps every card of a hand in one place while it waits and acts", () => {
		const hands = [
			["first", "interior", "last"],
			["four", "five", "six"],
		];
		const input = {
			game: "last-card",
			box: config.proofBoxes[0],
			seatCount: 2,
			counts: [3, 3],
			hands,
		};
		const actingTable = calculateTableLayout(config, { ...input, turn: 0 }),
			waitingTable = calculateTableLayout(config, { ...input, turn: 1 });
		const acting = actingTable.seats[0].row.poses,
			waiting = waitingTable.seats[0].row.poses;
		assert.equal(acting[0].rotate, 0);
		assert.notEqual(acting[1].rotate, 0);
		assert.ok(Math.abs(acting[1].rotate) <= 2);
		assert.notEqual(acting[1].dx, 0);
		assert.ok(Math.abs(acting[1].dx) <= 3);
		// the turn never moves a hand: its cards keep their turns, and the row keeps its outer edge or centre
		assert.deepEqual(acting, waiting);
		const actingRow = actingTable.seats[0].row,
			waitingRow = waitingTable.seats[0].row;
		assert.ok(
			Math.abs(
				actingRow.x +
					actingRow.width / 2 -
					(waitingRow.x + waitingRow.width / 2),
			) < 1e-9,
		);
		assert.equal(
			actingRow.cardWidth,
			waitingRow.cardWidth * config.turnCardShare,
		);
	});

	it("carries a candidate’s lane too narrow for one card into the current one-card turn", () => {
		const tight = structuredClone(config);
		tight.hand.axisHandWidth = 60;
		const table = calculateTableLayout(tight, {
			game: "last-card",
			seatCount: 1,
			box: config.proofBoxes[0],
			turn: 0,
			counts: [1],
		});
		assert.ok(
			table.problems.some(
				(issue) => issue.includes("rank") || issue.includes("lane"),
			),
		);
	});

	it("scrolls a hand only once its cards would close past the least step, which leaves every corner tab whole", () => {
		for (const input of combinations({
			game: games,
			box: config.proofBoxes,
			count: [0, 1, 11, 12, 13, 20, 30],
		})) {
			const scene = calculateTableLayout(config, {
				...input,
				seatCount: 4,
				turn: 1,
				counts: Array(4).fill(input.count),
			});

			for (const seat of scene.seats) {
				const least = leastHandStep(config, seat.row.cardWidth);
				assert.equal(
					seat.row.isScrolling,
					input.count > 1 && expectedRow(scene, seat, input.count).isScrolling,
					`${input.label} ${seat.at}`,
				);
				if (input.count > 1)
					assert.ok(seat.row.step >= least - 1e-9, `${input.label} ${seat.at}`);
			}
		}
	});
}

{
	const AXIS_PLACES = desktopLayoutAxisPlaces,
		near = desktopLayoutNear,
		eachTable = desktopLayoutEachTable;

	describe("The desktop table", () => {
		it("centres a top or foot row on its place", () =>
			eachTable(({ label, tables }) => {
				for (const { count, layout } of tables)
					for (const seat of layout.seats.filter((targetSeat) =>
						AXIS_PLACES.includes(targetSeat.at),
					)) {
						assert.ok(
							near(seat.row.x + seat.row.width / 2, seat.anchor.x),
							`${label}, ${count} cards: ${seat.at} row off its place`,
						);
					}
			}));

		it("lays every hand at one card width that never changes as it grows, the hand in turn a share larger, and scrolls one only past the least step", () =>
			eachTable(({ label, tables }) => {
				for (const { count, layout } of tables)
					for (const seat of layout.seats) {
						assertHandWidth({ seat, layout, count, label });
					}
			}));
	});
}

{
	const SEATED_GAMES = desktopLayoutSeatedGames,
		lay = desktopLayoutLay;

	describe("One standard of cards and hands a screen", () => {
		it("gives every hand on a screen one lane, so a hand of a length closes, shrinks and scrolls alike at every seat", () => {
			for (const box of [...config.proofBoxes, { width: 1920, height: 980 }]) {
				const lanes = new Set(),
					scrolls = new Set();
				for (const game of SEATED_GAMES)
					for (let seatCount = 1; seatCount <= 4; seatCount++) {
						for (const seat of lay({
							game,
							seatCount,
							box,
							turn: -1,
							count: 12,
						}).seats) {
							lanes.add(Math.round((seat.lane[1] - seat.lane[0]) * 1e6));
							scrolls.add(seat.row.isScrolling);
						}
					}
				assert.equal(lanes.size, 1, `${JSON.stringify(box)} lanes`);
				assert.equal(
					scrolls.size,
					1,
					JSON.stringify(box) +
						" a hand of twelve scrolls at one seat and not at another",
				);
			}
		});
	});
}
