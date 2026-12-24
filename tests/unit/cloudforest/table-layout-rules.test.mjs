// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
// Usage:
// The owners' rules of the desktop table, asserted on every table the model lays: every seated game, one to four seats, every seat in turn,
// hands of 1, 6, 12 and 20 cards, on every proof box of the layout config. Each rule is one check, named as the owners said it.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../scripts/shared/syntax/read-program.mjs";
import {
	resolveSourceUrl,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { combinations } from "../../browser/shared/combinations.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutTable } from "../../../src/cloudforest/features/table/managers/table-layout.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";

import { TABLE_LAYOUT as config } from "../../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();
// Screen classification and card tilt have their own proofs; this rule governs the geometry calculations.
const source = listBrowserModulePaths(
	ROOT,
	"src/cloudforest/features/table/managers/table-layout.mjs",
)
	.filter((path) => !/(?:screen-class|laid-tilt)\.mjs$/.test(path))
	.map((path) =>
		parseScript(readFileSync(resolveSourceUrl(path), "utf8"), path),
	);

const SEATED_GAMES = ["last-card", "collect", "ladder"];
const HAND_SIZES = [1, 6, 12, 20];
const AXIS_PLACES = ["foot", "top"];
// the sweep of table boxes between the least supported one and a wide tall screen
const SWEEP_STEP = 26;
const SWEEP_WIDEST = 1440;
const SWEEP_TALLEST = 860;
// a number written in the module is a rule's mathematics, never a layout value: halves, and the degrees of a turn
const MATHEMATICAL_NUMBERS = new Set([0, 1, 2]);

// an edge the rules align is equal to the pixel; a clearance the model keeps is config.slack
const ROUNDING = 0.5;
const near = (a, b) => Math.abs(a - b) <= ROUNDING;
const lay = (game, seatCount, box, turn, count) =>
	layoutTable(config, {
		game,
		seatCount,
		box,
		turn,
		counts: Array.from({ length: seatCount }, () => count),
	});
// the stump's edge at a height, on the seat's side
const stumpEdgeAt = (bark, y, isLeft) => {
	const across = (y - bark.y) / bark.radiusY;
	const half = bark.radiusX * Math.sqrt(Math.max(0, 1 - across * across));
	return isLeft ? bark.x - half : bark.x + half;
};

// every table of one game, count of seats and box: each seat in turn with each hand size
function tablesOf(game, seatCount, box) {
	const turns = Array.from({ length: seatCount + 1 }, (_, i) => i - 1);
	return Array.from(
		combinations({ turn: turns, count: HAND_SIZES }),
		({ turn, count }) => ({
			turn,
			count,
			layout: lay(game, seatCount, box, turn, count),
		}),
	);
}

function eachTable(check) {
	for (const row of combinations({
		box: config.proofBoxes,
		game: SEATED_GAMES,
		seatCount: [1, 2, 3, 4],
	})) {
		check({ ...row, tables: tablesOf(row.game, row.seatCount, row.box) });
	}
}

describe("The desktop table", () => {
	it("has no problem on any supported table", () =>
		eachTable(({ label, tables }) => {
			for (const { turn, count, layout } of tables)
				assert.deepEqual(
					layout.problems,
					[],
					`${label}, seat ${turn} in turn, ${count} cards`,
				);
		}));

	it("has no problem on any table from the least supported box up, swept in steps", () => {
		const { width: leastWidth, height: leastHeight } = config.leastBox;
		for (let width = leastWidth; width <= SWEEP_WIDEST; width += SWEEP_STEP)
			for (
				let height = leastHeight;
				height <= SWEEP_TALLEST;
				height += SWEEP_STEP
			) {
				for (const game of SEATED_GAMES)
					for (let seatCount = 1; seatCount <= 4; seatCount++)
						for (let turn = 0; turn < seatCount; turn++) {
							assert.deepEqual(
								lay(game, seatCount, { width, height }, turn, 6).problems,
								[],
								`${game}, ${seatCount} seats, ${width}x${height}, seat ${turn} in turn`,
							);
						}
			}
	});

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
			const four = lay(game, 4, box, -1, 6).seats.find(
				(seat) => seat.at === "top",
			);
			for (const { layout } of tables)
				for (const seat of layout.seats) {
					if (seat.at === "top")
						assert.deepEqual(
							seat.anchor,
							four.anchor,
							`${label}: top away from its four-seat place`,
						);
					else if (AXIS_PLACES.includes(seat.at))
						assert.ok(
							seat.anchor.x === layout.bark.x,
							`${label}: ${seat.at} off the vertical axis`,
						);
					else
						assert.ok(
							seat.anchor.y === layout.bark.y,
							`${label}: ${seat.at} off the horizontal axis`,
						);
				}
		}));

	it("never moves a plate with the count of cards or the turn", () =>
		eachTable(({ label, tables }) => {
			const first = tables[0].layout.seats.map((seat) => seat.plate);
			for (const { turn, count, layout } of tables)
				assert.deepEqual(
					layout.seats.map((seat) => seat.plate),
					first,
					`${label}, seat ${turn} in turn, ${count} cards`,
				);
		}));

	it("gives a side plate and its cards one outer edge, the stump's edge at the plate's height less the inset", () =>
		eachTable(({ game: _game, label, tables }) => {
			for (const { count, layout } of tables)
				for (const seat of layout.seats.filter(
					(seat) => !AXIS_PLACES.includes(seat.at),
				)) {
					const isLeft = seat.at === "left";
					const plateEdge = isLeft
						? seat.plate.x
						: seat.plate.x + seat.plate.width;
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

	// The approved top and foot plates straddle the bark. The side plates sit on the
	// stump with their cards. Every plate, including its bar, still fits the table.
	it("keeps side plates on the bark and every plate inside the table", () =>
		eachTable(({ label, tables }) => {
			for (const { layout } of tables)
				for (const seat of layout.seats) {
					const { x, y, width, height } = seat.plate;
					for (const edge of [x, x + width])
						for (const level of [y, y + height + seat.bar]) {
							assert.ok(
								edge >= 0 &&
									edge <= layout.box.width &&
									level >= 0 &&
									level <= layout.box.height,
								label + " " + seat.at,
							);
							if (!AXIS_PLACES.includes(seat.at)) {
								const { bark } = layout;
								assert.ok(
									Math.hypot(
										(edge - bark.x) / bark.radiusX,
										(level - bark.y) / bark.radiusY,
									) <= 1,
									label + " " + seat.at,
								);
							}
						}
				}
		}));

	it("centres a top or foot row on its place", () =>
		eachTable(({ label, tables }) => {
			for (const { count, layout } of tables)
				for (const seat of layout.seats.filter((seat) =>
					AXIS_PLACES.includes(seat.at),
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
					if (!seat.lane) continue;
					const common = layout.waitingWidth;
					const width = seat.row.cardWidth;
					// the hand in turn is a share larger, every other hand at the common size, whatever the count of its cards
					const size = seat.isTurn ? common * config.turnCardShare : common;
					assert.ok(
						Math.abs(width - size) < 0.5,
						`${label}: a ${seat.at} hand of ${count} at ${Math.round(width)} beside ${Math.round(size)}`,
					);
					if (count > 1) {
						const fitting = (seat.lane[1] - seat.lane[0] - width) / (count - 1);
						assert.equal(
							seat.row.isScrolling,
							fitting < width * config.leastStepShare - 1e-9,
							`${label}: a ${seat.at} hand of ${count}`,
						);
						// a scrolling hand lies at the least step, so a drawn card neither resizes nor spreads the others
						if (seat.row.isScrolling)
							assert.ok(
								Math.abs(seat.row.step - width * config.leastStepShare) < 1,
								`${label}: a scrolling ${seat.at} hand of ${count} at step ${seat.row.step}`,
							);
					}
				}
		}));

	it("lays Ladder and Collect identically, with the whole list or rung track under the plate", () => {
		for (const box of config.proofBoxes)
			for (let seatCount = 1; seatCount <= 4; seatCount++)
				for (let turn = -1; turn < seatCount; turn++) {
					const collect = lay("collect", seatCount, box, turn, 6),
						ladder = lay("ladder", seatCount, box, turn, 6);
					const reference = lay("last-card", seatCount, box, turn, 6);
					collect.seats.forEach((seat, index) => {
						const other = reference.seats[index];
						assert.deepEqual(seat.plate, ladder.seats[index].plate);
						assert.deepEqual(seat.row, ladder.seats[index].row);
						assert.equal(
							seat.bar,
							config.plateBar.offset +
								config.plateBar.icon +
								config.plateBar.markGap +
								config.plateBar.mark,
						);
						assert.equal(seat.plate.width, other.plate.width);
						assert.equal(seat.plate.height, other.plate.height);
						assert.ok(
							near(
								seat.plate.y,
								other.plate.y - (seat.at === "top" ? 0 : seat.bar),
							),
						);
						if (!seat.side) assert.ok(near(seat.plate.x, other.plate.x));
					});
				}
	});
});

describe("One standard of cards and hands a screen", () => {
	it("lays every count of seats and every seated game at one card size on a screen", () => {
		for (const box of [
			...config.proofBoxes,
			{ width: 1920, height: 980 },
			{ width: 1536, height: 740 },
		]) {
			const sizes = new Set(
				SEATED_GAMES.flatMap((game) =>
					[1, 2, 3, 4].map(
						(seatCount) => lay(game, seatCount, box, -1, 6).waitingWidth,
					),
				),
			);
			assert.equal(
				sizes.size,
				1,
				JSON.stringify(box) + ": " + [...sizes].join(", "),
			);
		}
	});
	it("gives every hand on a screen one lane, so a hand of a length closes, shrinks and scrolls alike at every seat", () => {
		for (const box of [...config.proofBoxes, { width: 1920, height: 980 }]) {
			const lanes = new Set(),
				scrolls = new Set();
			for (const game of SEATED_GAMES)
				for (let seatCount = 1; seatCount <= 4; seatCount++) {
					for (const seat of lay(game, seatCount, box, -1, 12).seats) {
						lanes.add(Math.round((seat.lane[1] - seat.lane[0]) * 1e6));
						scrolls.add(seat.row.isScrolling);
					}
				}
			assert.equal(lanes.size, 1, JSON.stringify(box) + " lanes");
			assert.equal(
				scrolls.size,
				1,
				JSON.stringify(box) +
					" a hand of twelve scrolls at one seat and not at another",
			);
		}
	});
	it("never lays smaller cards on a wider and taller screen than the design screen", () => {
		assert.ok(
			lay("last-card", 4, { width: 1920, height: 980 }, -1, 6).waitingWidth >=
				lay("last-card", 4, { width: 1440, height: 847 }, -1, 6).waitingWidth,
		);
	});
});

describe("The layout module", () => {
	it("writes no layout value of its own: every number but a rule's mathematics comes from the config", () => {
		const numbers = source.flatMap((program) =>
			[...readScriptNodes(program)]
				.filter(
					({ node, parent }) =>
						node.type === "Literal" &&
						typeof node.value === "number" &&
						!(
							parent.type === "VariableDeclarator" &&
							parent.id.name === "HALF_TURN" &&
							node.value === 180
						),
				)
				.map(({ node }) => node.value),
		);
		assert.deepEqual(
			[
				...new Set(
					numbers.filter((number) => !MATHEMATICAL_NUMBERS.has(number)),
				),
			],
			[],
		);
	});
});
