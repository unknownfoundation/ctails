import { describe, it } from "node:test";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	TALL as desktopLayoutTall,
	SEAT_COUNTS as desktopLayoutSeatCounts,
	MOST_OFFSET_DEGREES as desktopLayoutMostOffsetDegrees,
	turnLayout as desktopLayoutTurnLayout,
	barkOf as desktopLayoutBarkOf,
	gap as desktopLayoutGap,
	AXIS_PLACES as desktopLayoutAxisPlaces,
	near as desktopLayoutNear,
	lay as desktopLayoutLay,
	stumpEdgeAt as desktopLayoutStumpEdgeAt,
	eachTable as desktopLayoutEachTable,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";

const checkXYWidthHeightSeat = ({ seat, layout, label, axisPlaces }) => {
	const { x, y, width, height } = seat.plate;
	for (const edge of [x, x + width])
		for (const level of [y, y + height + seat.bar]) {
			assert.ok(
				edge >= 0 &&
					edge <= layout.box.width &&
					level >= 0 &&
					level <= layout.box.height,
				`${label} ${seat.at}`,
			);
			if (!axisPlaces.includes(seat.at)) {
				const { bark } = layout;
				assert.ok(
					Math.hypot(
						(edge - bark.x) / bark.radiusX,
						(level - bark.y) / bark.radiusY,
					) <= 1,
					`${label} ${seat.at}`,
				);
			}
		}
};

const checkIsLeft = ({ seat, layout, stumpEdgeAt, near, label, count }) => {
	const isLeft = seat.at === "left";
	const plateEdge = isLeft ? seat.plate.x : seat.plate.x + seat.plate.width;
	const rowEdge = isLeft ? seat.row.x : seat.row.x + seat.row.width;
	const cardsBottom = seat.outerLine + layout.cardHeight;
	const farthest =
		Math.abs(seat.plate.y - layout.ring.y) >
		Math.abs(cardsBottom - layout.ring.y)
			? seat.plate.y
			: cardsBottom;
	const stump = stumpEdgeAt(layout.ring, farthest, isLeft);
	assert.ok(
		near(plateEdge, rowEdge),
		`${label}, ${count} cards: ${seat.at} plate edge ${plateEdge} against cards ${rowEdge}`,
	);
	assert.ok(
		near(plateEdge, stump),
		`${label}: ${seat.at} edge ${plateEdge} against the stump's ${stump}`,
	);
};

const checkSeatTopAssertDeepequalSeat = ({
	seat,
	four,
	label,
	axisPlaces,
	layout,
}) => {
	if (seat.at === "top")
		assert.deepEqual(
			seat.anchor,
			four.anchor,
			`${label}: top away from its four-seat place`,
		);
	else if (axisPlaces.includes(seat.at))
		assert.ok(
			seat.anchor.x === layout.bark.x,
			`${label}: ${seat.at} off the vertical axis`,
		);
	else
		assert.ok(
			seat.anchor.y === layout.bark.y,
			`${label}: ${seat.at} off the horizontal axis`,
		);
};

{
	const TALL = desktopLayoutTall,
		SEAT_COUNTS = desktopLayoutSeatCounts,
		MOST_OFFSET_DEGREES = desktopLayoutMostOffsetDegrees,
		turnLayout = desktopLayoutTurnLayout,
		barkOf = desktopLayoutBarkOf;

	describe("The seats round the stump", () => {
		it("keep each seat within the small offset of its even place, measured from where the seat stands", () => {
			let measured = 0;
			for (const count of SEAT_COUNTS)
				for (const seat of turnLayout({
					game: "ladder",
					seatCount: count,
					box: TALL,
				}).seats) {
					const bark = barkOf(TALL);
					const angle =
						((Math.atan2(
							(seat.anchor.x - bark.x) / bark.rx,
							-(seat.anchor.y - bark.y) / bark.ry,
						) *
							180) /
							Math.PI +
							360) %
						360;
					const difference = Math.min(
						Math.abs(angle - seat.angle),
						360 - Math.abs(angle - seat.angle),
					);
					assert.ok(
						difference <= MOST_OFFSET_DEGREES,
						count +
							" seats, " +
							seat.at +
							": " +
							difference +
							" degrees from its even place",
					);
					measured++;
				}
			assert.equal(measured, 2 + 3 + 4);
		});
	});
}

{
	const gap = desktopLayoutGap;

	it("raises the aligned top unit and takes both side units to their widest shared position at 1440", () => {
		const base = structuredClone(config);
		Object.assign(base.seats.ring, { topRise: 0, sideApproach: 0 });
		base.airToMiddle = 16;
		const input = {
			game: "last-card",
			box: { width: 1440, height: 847 },
			seatCount: 4,
			turn: 1,
			counts: [6, 12, 6, 6],
		};
		const before = calculateTableLayout(base, input);
		const after = calculateTableLayout(config, input);
		assert.ok(after.cardWidth >= before.cardWidth);
		const [, left, top, right] = after.seats;
		assert.ok(top.row.y < before.seats[2].row.y);
		assert.equal(top.plate.y, top.row.y);
		assert.ok(left.plate.x < before.seats[1].plate.x);
		assert.ok(right.plate.x > before.seats[3].plate.x);
		// At this box the plain plate reaches its widest chord first. Moving farther
		// would draw its bottom card corner back in, even if a barred plate still gained.
		for (const seat of [left, right]) {
			assert.ok(
				Math.abs(
					(seat.plate.y + seat.outerLine + after.cardHeight) / 2 - after.ring.y,
				) < 1e-6,
			);
		}
		assert.ok(gap(after.centre.box, left.row) >= config.airToMiddle - 1e-6);
	});
}

{
	const AXIS_PLACES = desktopLayoutAxisPlaces,
		near = desktopLayoutNear,
		lay = desktopLayoutLay,
		stumpEdgeAt = desktopLayoutStumpEdgeAt,
		eachTable = desktopLayoutEachTable;

	describe("The desktop table", () => {
		it("seats one at the foot, two at the foot and top, three at the foot, left and top, four on all four axes", () =>
			eachTable(({ seatCount, label, tables }) => {
				const expected = {
					1: ["foot"],
					2: ["foot", "top"],
					3: ["foot", "left", "top"],
					4: ["foot", "left", "top", "right"],
				}[seatCount];
				for (const { layout } of tables)
					assert.deepEqual(
						layout.seats.map((seat) => seat.at),
						expected,
						label,
					);
			}));

		it("puts the foot and side seats of one to three seats exactly on their axes, and the top seat where four seats put it", () =>
			eachTable(({ game, box, seatCount, label, tables }) => {
				if (seatCount === 4) return;
				const four = lay({
					game,
					seatCount: 4,
					box,
					turn: -1,
					count: 6,
				}).seats.find((seat) => seat.at === "top");
				for (const { layout } of tables)
					for (const seat of layout.seats) {
						checkSeatTopAssertDeepequalSeat({
							seat,
							four,
							label,
							axisPlaces: AXIS_PLACES,
							layout,
						});
					}
			}));

		it("gives a side plate and its cards one outer edge, the stump's edge at the plate's height less the inset", () =>
			eachTable(({ game: _game, label, tables }) => {
				for (const { count, layout } of tables)
					for (const seat of layout.seats.filter(
						(targetSeat) => !AXIS_PLACES.includes(targetSeat.at),
					)) {
						checkIsLeft({ seat, layout, stumpEdgeAt, near, label, count });
					}
			}));

		it("gives the top plate its cards' top edge and the foot plate its cards' bottom edge", () =>
			eachTable(({ label, tables }) => {
				for (const { count, layout } of tables)
					for (const seat of layout.seats) {
						if (seat.at === "top")
							assert.ok(
								near(seat.plate.y, seat.row.y),
								`${label}, ${count} cards: top plate ${seat.plate.y} against cards ${seat.row.y}`,
							);
						// the foot plate's block (with Collect's bar under it) ends at the cards' bottom
						if (seat.at === "foot") {
							const block = seat.plate.y + seat.plate.height + (seat.bar ?? 0);
							assert.ok(
								near(block, seat.row.y + seat.row.height),
								`${label}, ${count} cards: foot plate's bottom against its cards'`,
							);
						}
					}
			}));

		it("keeps side plates on the bark and every plate inside the table", () =>
			eachTable(({ label, tables }) => {
				for (const { layout } of tables)
					for (const seat of layout.seats) {
						checkXYWidthHeightSeat({
							seat,
							layout,
							label,
							axisPlaces: AXIS_PLACES,
						});
					}
			}));
	});
}
