// The table places the seats and shared objects in the same scene throughout each turn.
// Usage:
import { describe, it } from "node:test";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { performance } from "node:perf_hooks";
import { combinations } from "../../../../../../support/cloudforest/combinations.mjs";

import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../../../../../scripts/shared/syntax/read-program.mjs";
import {
	resolveSourceUrl,
	ROOT,
} from "../../../../../../../scripts/shared/testing/roots.mjs";
import { readFileSync } from "node:fs";
import { listBrowserModulePaths } from "../../../../../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import {
	TALL as desktopLayoutTall,
	LOW as desktopLayoutLow,
	LAPTOP as desktopLayoutLaptop,
	SEAT_COUNTS as desktopLayoutSeatCounts,
	turnLayout as desktopLayoutTurnLayout,
	SEATED_GAMES as desktopLayoutSeatedGames,
	DESKTOP_SWEEP_BOXES as desktopLayoutDesktopSweepBoxes,
	gap as desktopLayoutGap,
	expectedRow as desktopLayoutExpectedRow,
	plateBlock as desktopLayoutPlateBlock,
	near as desktopLayoutNear,
	lay as desktopLayoutLay,
	eachTable as desktopLayoutEachTable,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";
import {
	prepareLayout,
	checkSeatLayoutSeatsRowSeat,
	checkIIObjectsLengthI,
} from "./table-layout-checks.mjs";

const SCREEN_CLASS_LAID_TILT_PATTERN =
	/(?:screen-class|laid-tilt|fnv-hash)\.mjs$/;

{
	const TALL = desktopLayoutTall,
		LOW = desktopLayoutLow,
		LAPTOP = desktopLayoutLaptop,
		SEAT_COUNTS = desktopLayoutSeatCounts,
		turnLayout = desktopLayoutTurnLayout;

	describe("The Ladder table", () => {
		it("leaves room for the top seat to show three complete cards at 1024", () => {
			const layout = turnLayout({ game: "ladder", seatCount: 4, box: LAPTOP });
			assert.equal(
				layout.seats.find((seat) => seat.at === "top").row.isScrolling,
				false,
			);
			assert.deepEqual(layout.problems, []);
		});
		it("keeps the pile and common owl on the table at every seat count", () => {
			for (const seatCount of SEAT_COUNTS)
				for (const box of [TALL, LOW]) {
					const scene = calculateTableLayout(config, {
						game: "ladder",
						seatCount,
						box,
						turn: 0,
						counts: Array(seatCount).fill(3),
					});
					assert.equal(scene.board, null);
					assert.equal(scene.centre.pile.width, scene.waitingWidth);
					assert.equal(scene.creatures.owl.y, config.creatures.owl.top);
					assert.equal(
						scene.creatures.owl.x + scene.creatures.owl.width,
						box.width - 64,
					);
				}
		});
	});
}

{
	const games = desktopLayoutSeatedGames,
		boxes = desktopLayoutDesktopSweepBoxes,
		gap = desktopLayoutGap,
		expectedRow = desktopLayoutExpectedRow,
		plateBlock = desktopLayoutPlateBlock;

	it("keeps the plates still, every hand clear and the first twelve ranks visible on the whole desktop matrix", (t) => {
		const started = performance.now();
		let tables = 0,
			broken = 0,
			first,
			smallest = Infinity,
			where = "",
			middleGap = Infinity,
			middleWhere = "",
			arrowGap = Infinity,
			arrowWhere = "";
		const hands = Array.from({ length: 4 }, (_, seat) =>
			Array.from({ length: 20 }, (_unused, card) => `seat${seat}card${card}`),
		);
		for (const { box, game, seatCount, label } of combinations({
			box: boxes,
			game: games,
			seatCount: [1, 2, 3, 4],
		})) {
			let plates;
			const turns = Array.from({ length: seatCount + 1 }, (_, i) => i - 1);
			for (const { turn, count } of combinations({
				turn: turns,
				count: [1, 6, 12, 20],
			})) {
				const { layout, issues, objects } = prepareLayout({
					game,
					seatCount,
					box,
					turn,
					count,
					hands,
					stepState: {
						get plates() {
							return plates;
						},
						set plates(value) {
							plates = value;
						},
					},
				});
				checkSeatLayoutSeatsRowSeat({
					layout,
					issues,
					objects,
					plateBlock,
					expectedRow,
					count,
				});
				checkIIObjectsLengthI({
					objects,
					gap,
					label,
					turn,
					count,
					issues,
					stepState: {
						get arrowGap() {
							return arrowGap;
						},
						set arrowGap(value) {
							arrowGap = value;
						},
						get arrowWhere() {
							return arrowWhere;
						},
						set arrowWhere(value) {
							arrowWhere = value;
						},
						get middleGap() {
							return middleGap;
						},
						set middleGap(value) {
							middleGap = value;
						},
						get middleWhere() {
							return middleWhere;
						},
						set middleWhere(value) {
							middleWhere = value;
						},
						get smallest() {
							return smallest;
						},
						set smallest(value) {
							smallest = value;
						},
						get where() {
							return where;
						},
						set where(value) {
							where = value;
						},
						get broken() {
							return broken;
						},
						set broken(value) {
							broken = value;
						},
						get first() {
							return first;
						},
						set first(value) {
							first = value;
						},
						get tables() {
							return tables;
						},
						set tables(value) {
							tables = value;
						},
					},
				});
			}
		}
		t.diagnostic(
			tables +
				" tables, " +
				broken +
				" with problems, smallest gap " +
				smallest +
				" at " +
				where +
				", minimum hand to middle " +
				middleGap +
				" at " +
				middleWhere +
				", minimum arrow clearance " +
				arrowGap +
				" at " +
				arrowWhere +
				", " +
				Math.round(performance.now() - started) +
				" ms",
		);
		assert.equal(tables, 32256);
		assert.equal(broken, 0, JSON.stringify(first));
		assert.ok(performance.now() - started < 10000, "matrix under ten seconds");
	});

	it("reuses the current furniture and drops it when the box changes", () => {
		const input = {
			game: "collect",
			seatCount: 3,
			counts: [1, 1, 1],
			turn: 0,
			box: config.proofBoxes[0],
		};
		const first = calculateTableLayout(config, input);
		assert.equal(
			first.ring,
			calculateTableLayout(config, { ...input, turn: 1, counts: [12, 1, 1] })
				.ring,
		);
		calculateTableLayout(config, { ...input, box: config.proofBoxes[1] });
		assert.notEqual(first.ring, calculateTableLayout(config, input).ring);
	});
}

{
	const SEATED_GAMES = desktopLayoutSeatedGames,
		near = desktopLayoutNear,
		lay = desktopLayoutLay,
		eachTable = desktopLayoutEachTable;

	const SWEEP_STEP = 26;

	const SWEEP_WIDEST = 1440;

	const SWEEP_TALLEST = 860;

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
									lay({
										game,
										seatCount,
										box: { width, height },
										turn,
										count: 6,
									}).problems,
									[],
									`${game}, ${seatCount} seats, ${width}x${height}, seat ${turn} in turn`,
								);
							}
				}
		});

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

		it("lays Ladder and Collect identically, with the whole list or rung track under the plate", () => {
			for (const box of config.proofBoxes)
				for (let seatCount = 1; seatCount <= 4; seatCount++)
					for (let turn = -1; turn < seatCount; turn++) {
						const collect = lay({
								game: "collect",
								seatCount,
								box,
								turn,
								count: 6,
							}),
							ladder = lay({ game: "ladder", seatCount, box, turn, count: 6 });
						const reference = lay({
							game: "last-card",
							seatCount,
							box,
							turn,
							count: 6,
						});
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
}

{
	startPageInputs();

	const source = listBrowserModulePaths(
		ROOT,
		"src/cloudforest/features/table/engine/layout/table-layout.mjs",
	)
		.filter((path) => !SCREEN_CLASS_LAID_TILT_PATTERN.test(path))
		.map((path) =>
			parseScript(readFileSync(resolveSourceUrl(path), "utf8"), path),
		);

	const MATHEMATICAL_NUMBERS = new Set([0, 1, 2]);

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
}
