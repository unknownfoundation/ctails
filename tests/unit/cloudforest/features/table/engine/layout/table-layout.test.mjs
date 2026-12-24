// The table places the seats and shared objects in the same scene throughout each turn.
// Usage:
import { describe, it } from "node:test";
import { calculateTableLayout } from "../../../../../../support/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { performance } from "node:perf_hooks";
import { combinations } from "../../../../../../browser/shared/combinations.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../../../../../src/cloudforest/features/table/engine/layout/hand-rows.mjs";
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
import * as desktopLayout from "../../../../../../support/cloudforest/desktop-layout-fixture.mjs";
import assert from "node:assert/strict";

{
	const { TALL, LOW, LAPTOP, SEAT_COUNTS, turnLayout } = desktopLayout;

	describe("The Ladder table", () => {
		it("leaves room for the top seat to show three complete cards at 1024", () => {
			const layout = turnLayout("ladder", 4, LAPTOP);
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
	const {
		SEATED_GAMES: games,
		DESKTOP_SWEEP_BOXES: boxes,
		gap,
		expectedRow,
		plateBlock,
	} = desktopLayout;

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
			Array.from({ length: 20 }, (_, card) => "seat" + seat + "card" + card),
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
				const layout = calculateTableLayout(config, {
					game,
					seatCount,
					box,
					turn,
					counts: Array(seatCount).fill(count),
					hands: hands.slice(0, seatCount).map((hand) => hand.slice(0, count)),
				});
				const issues = [...layout.problems];
				const current = JSON.stringify(layout.seats.map((s) => s.plate));
				plates ??= current;
				if (plates !== current) issues.push("plates moved");
				const objects = [
					["middle", layout.centre.box],
					["arrow", layout.centre.arrow],
					...Object.entries(layout.head),
					...Object.entries(layout.creatures),
					["speech", layout.speech],
				];
				for (const seat of layout.seats) {
					const { row } = seat;
					// The owners approved the top and foot plates over the rim. Only the side
					// units have an inset edge, and their full bars and cards must fit there.
					if (seat.side) {
						const left = seat.at === "left";
						const outside = left
							? seat.plate.x
							: seat.plate.x + seat.plate.width;
						const handEdge = left ? row.x : row.x + row.width;
						const { ring } = layout;
						const dy = Math.max(
							Math.abs(seat.plate.y - ring.y),
							Math.abs(seat.outerLine + layout.cardHeight - ring.y),
						);
						const rim = ring.radiusX * Math.sqrt(1 - (dy / ring.radiusY) ** 2);
						if (
							Math.abs(Math.abs(outside - ring.x) - rim) > 0.5 ||
							Math.abs(outside - handEdge) > 0.5
						)
							issues.push("side edge " + seat.at);
					}
					objects.push(
						[seat.at + " plate", plateBlock(seat)],
						[seat.at + " hand", row.painted ?? row],
					);
					// every hand, in turn or waiting, lies alike: it closes, then grows smaller, and only then scrolls
					const least = leastHandStep(config, row.cardWidth),
						expected = expectedRow(layout, seat, count);
					if (count > 1 && row.isScrolling !== expected.isScrolling)
						issues.push(seat.at + " scroll");
					if (count > 1 && !row.isScrolling && row.step + 1e-9 < least)
						issues.push("rank covered");
					if (Math.abs(row.cardWidth - expected.cardWidth) > 0.5)
						issues.push(seat.at + " width");
				}
				for (let i = 0; i < objects.length; i++)
					for (const [other, b] of objects.slice(i + 1)) {
						const [name, a] = objects[i],
							distance = gap(a, b);
						if (
							(name === "owl" && other === "speech") ||
							(name === "middle" && other === "arrow")
						)
							continue;
						if (name === "arrow" && distance < arrowGap) {
							arrowGap = distance;
							arrowWhere = label + " " + turn + "/" + count + " " + other;
						}
						if (
							name === "middle" &&
							other.endsWith(" hand") &&
							distance < middleGap
						) {
							middleGap = distance;
							middleWhere = label + " " + turn + "/" + count + " " + other;
						}
						if (distance < smallest) {
							smallest = distance;
							where =
								label + " " + turn + "/" + count + " " + name + " / " + other;
						}
						const required =
							name === "middle" && other.endsWith(" hand")
								? config.airToMiddle
								: 16;
						if (distance + 0.000001 < required)
							issues.push(name + " / " + other + " " + distance);
					}
				if (issues.length) {
					broken++;
					first ??= { label, turn, count, issues };
				}
				tables++;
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
	const { SEATED_GAMES, near, lay, eachTable } = desktopLayout;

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
									lay(game, seatCount, { width, height }, turn, 6).problems,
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
}

{
	startPageInputs();

	const source = listBrowserModulePaths(
		ROOT,
		"src/cloudforest/features/table/engine/layout/table-layout.mjs",
	)
		.filter((path) => !/(?:screen-class|laid-tilt|fnv-hash)\.mjs$/.test(path))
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
