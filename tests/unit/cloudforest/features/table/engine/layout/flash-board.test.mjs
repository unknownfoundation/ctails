// The Flash board reserves a separate clearance from the two end plates.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { resolveLayoutSettings } from "../../../../../../../src/cloudforest/features/table/engine/layout/layout-settings.mjs";
import { findLayoutProblems } from "../../../../../../../src/cloudforest/features/table/engine/layout/table-layout-problems.mjs";
import {
	calculateTableLayout,
	barkOf as desktopLayoutBarkOf,
	DESKTOP_SWEEP_BOXES as desktopLayoutDesktopSweepBoxes,
	FLASH_PLACES as desktopLayoutFlashPlaces,
	gap as desktopLayoutGap,
	LAPTOP as desktopLayoutLaptop,
	LAYOUT_PIXEL_ROUNDING as desktopLayoutLayoutPixelRounding,
	LOW as desktopLayoutLow,
	overlaps as desktopLayoutOverlaps,
	POOL_SHARE as desktopLayoutPoolShare,
	TALL as desktopLayoutTall,
	turnLayout as desktopLayoutTurnLayout,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../../../../../fixtures/cloudforest/table-proof-boxes.mjs";
import { combinations } from "../../../../../../support/cloudforest/combinations.mjs";
import { registerFlashBoardTiltCases } from "./register-flash-board-tilt-cases.mjs";

const twoSeatFlash = {
	box: { width: 1440, height: 847 },
	game: "flash",
	seatCount: 2,
	turn: -1,
	counts: [],
	boardPlaces: 20,
};

it("reports a board crossing the top reserved edge", () => {
	const scene = calculateTableLayout(config, twoSeatFlash);
	const settings = resolveLayoutSettings(config, scene.screenClass, "flash");
	const band = {
		top: scene.board.y,
		bottom: scene.board.y + scene.board.height,
		sides: [],
	};
	assert.deepEqual(findLayoutProblems(settings, scene, band), []);
	assert.deepEqual(
		findLayoutProblems(settings, scene, { ...band, top: band.top + 1 }),
		["flash-board-crowds-plates"],
	);
});

{
	const TALL = desktopLayoutTall,
		LOW = desktopLayoutLow,
		LAPTOP = desktopLayoutLaptop,
		ROUNDING = desktopLayoutLayoutPixelRounding,
		POOL_SHARE = desktopLayoutPoolShare,
		FLASH_PLACES = desktopLayoutFlashPlaces,
		turnLayout = desktopLayoutTurnLayout,
		overlaps = desktopLayoutOverlaps,
		barkOf = desktopLayoutBarkOf;

	describe("Flash's board and the critters", () => {
		it("fits every full board on the bark with every seat plate clear", () => {
			for (const box of [TALL, LOW, LAPTOP])
				for (const seatCount of [1, 2, 3, 4]) {
					const layout = calculateTableLayout(config, {
						game: "flash",
						seatCount,
						box,
						turn: 0,
						counts: [],
						boardPlaces: FLASH_PLACES[seatCount - 1],
					});
					const label = `${box.width}x${box.height} / ${seatCount} seats`;
					assert.deepEqual(layout.problems, [], label);
					const { board, bark } = layout;
					for (const x of [board.x, board.x + board.width])
						for (const y of [board.y, board.y + board.height]) {
							assert.ok(
								((x - bark.x) / bark.radiusX) ** 2 +
									((y - bark.y) / bark.radiusY) ** 2 <=
									1,
								label,
							);
						}
				}
		});
		it("centres Flash's board across the stump and midway between its end plates, and keeps every critter clear of every plate", () => {
			const layout = turnLayout({ game: "flash", seatCount: 4, box: TALL });
			const bark = barkOf(TALL);
			const top = layout.seats.find((seat) => seat.at === "top").plate,
				foot = layout.seats.find((seat) => seat.at === "foot").plate;
			assert.ok(
				Math.abs(layout.board.x + layout.board.width / 2 - bark.x) <= ROUNDING,
			);
			assert.ok(
				Math.abs(
					layout.board.y +
						layout.board.height / 2 -
						(top.y + top.height + foot.y) / 2,
				) <= ROUNDING,
			);
			for (const critter of Object.values(layout.critters))
				for (const seat of layout.seats)
					assert.equal(overlaps(critter, seat.plate), false);
			assert.equal(layout.centre, null, "Flash has no deck, pile or lantern");
		});
		it("seats the one player of a Flash table at the foot, plate alone, clear of the board and the critters", () => {
			for (const box of [TALL, LOW, LAPTOP]) {
				const layout = calculateTableLayout(config, {
					game: "flash",
					seatCount: 1,
					box,
					turn: 0,
					counts: [0],
					boardPlaces: 20,
					ellipseShare: POOL_SHARE,
				});
				assert.deepEqual(
					layout.problems,
					[],
					`Flash with one seat at ${box.width}x${box.height}`,
				);
				assert.equal(layout.seats.length, 1);
				assert.equal(layout.seats[0].at, "foot");
			}
		});
		it("keeps the same critters across all three Collect turns at laptop size", () => {
			const first = turnLayout({
				game: "collect",
				seatCount: 3,
				box: LAPTOP,
			}).critters;
			for (const turn of [0, 1, 2])
				assert.deepEqual(
					Object.keys(
						turnLayout({
							game: "collect",
							seatCount: 3,
							box: LAPTOP,
							options: { turn },
						}).critters,
					),
					Object.keys(first),
				);
		});
	});
}

{
	const boxes = desktopLayoutDesktopSweepBoxes,
		gap = desktopLayoutGap;

	it("keeps every Flash plate clear of boards of twenty and thirty in every proof box and sweep box", (t) => {
		let tables = 0,
			singleSeatWidth;
		for (const input of combinations({
			box: boxes,
			boardPlaces: [20, 30],
			seatCount: [1, 2, 3, 4],
		})) {
			const scene = calculateTableLayout(config, {
				...input,
				game: "flash",
				counts: [],
				turn: -1,
			});
			if (input.seatCount === 1) singleSeatWidth = scene.cardWidth;
			assert.equal(
				scene.cardWidth,
				singleSeatWidth,
				`${input.label} keeps the same board when seats are added`,
			);
			for (const seat of scene.seats)
				assert.ok(
					gap(scene.board, seat.plate) >= 16 - 1e-6,
					`${input.label} ${seat.at}`,
				);
			for (const { at, plate } of scene.seats) {
				if (at === "top")
					assert.ok(
						plate.y + plate.height <= scene.ring.y,
						`${input.label} top`,
					);
				if (at === "foot")
					assert.ok(plate.y >= scene.ring.y, `${input.label} foot`);
			}
			assert.deepEqual(scene.problems, [], input.label);
			tables++;
		}
		assert.equal(tables, 1536);
		t.diagnostic(`${tables} Flash tables, 0 with problems`);
	});

	it("stands the Flash board midway between the top and foot plates, its own air clear of each, the plates on its axis", () => {
		const air = config.games.flash.board.endPlateAir;
		assert.ok(
			air > config.air,
			"the board keeps more air to its end plates than objects keep to each other",
		);
		let tables = 0;
		for (const input of combinations({
			box: boxes,
			boardPlaces: [20, 30],
			seatCount: [2, 3, 4],
		})) {
			const scene = calculateTableLayout(config, {
				...input,
				game: "flash",
				counts: [],
				turn: -1,
			});
			const top = scene.seats.find((seat) => seat.at === "top").plate,
				foot = scene.seats.find((seat) => seat.at === "foot").plate;
			const above = scene.board.y - (top.y + top.height),
				below = foot.y - (scene.board.y + scene.board.height);
			assert.ok(
				above >= air - 1e-6 && below >= air - 1e-6,
				`${input.label} ${above} ${below}`,
			);
			assert.ok(
				Math.abs(above - below) <= 1,
				`${input.label} midway ${above} ${below}`,
			);
			for (const plate of [top, foot])
				assert.ok(
					Math.abs(
						plate.x + plate.width / 2 - (scene.board.x + scene.board.width / 2),
					) <= 1,
					`${input.label} on the axis`,
				);
			tables++;
		}
		assert.equal(tables, boxes.length * 6);
	});

	it("reports a Flash board nearer an end plate than its own air, though clear of it by the common air", () => {
		const clear = calculateTableLayout(config, twoSeatFlash);
		const settings = resolveLayoutSettings(config, clear.screenClass, "flash");
		assert.deepEqual(findLayoutProblems(settings, clear), []);
		const top = clear.seats.find((seat) => seat.at === "top");
		const nearer =
			config.air + (config.games.flash.board.endPlateAir - config.air) / 2;
		const lowered = {
			...top,
			plate: { ...top.plate, y: clear.board.y - nearer - top.plate.height },
		};
		const crowded = {
			...clear,
			seats: clear.seats.map((seat) => (seat === top ? lowered : seat)),
		};
		assert.ok(
			findLayoutProblems(settings, crowded).some((issue) =>
				issue.startsWith("board too close to plate"),
			),
		);
	});

	it("keeps the Flash end plates on the board's axis at one height, and the board at one size, for every count of seats", () => {
		for (const box of [
			{ width: 1440, height: 847 },
			{ width: 1280, height: 748 },
			{ width: 1024, height: 600 },
		]) {
			const tables = [1, 2, 3, 4].map((seatCount) =>
				calculateTableLayout(config, {
					game: "flash",
					box,
					seatCount,
					turn: -1,
					counts: [],
					boardPlaces: 20,
				}),
			);
			const foot = tables.map(
				(table) => table.seats.find((seat) => seat.at === "foot").plate,
			);
			assert.ok(
				foot.every((plate) => plate.y === foot[0].y),
				`${JSON.stringify(box)} foot height`,
			);
			assert.ok(
				tables.every(
					(table) =>
						table.cardWidth === tables[0].cardWidth &&
						table.board.y === tables[0].board.y,
				),
				`${JSON.stringify(box)} board`,
			);
			for (const table of tables)
				for (const { at, plate } of table.seats) {
					if (at === "top" || at === "foot")
						assert.ok(
							Math.abs(plate.x + plate.width / 2 - table.ring.x) < 1e-9,
							`${JSON.stringify(box)} ${at}`,
						);
				}
		}
	});

	it("allows a rim-crossing axis plate and still reports its table and clearance faults", () => {
		const input = {
			game: "flash",
			box: proofBoxes[0],
			seatCount: 4,
			turn: -1,
			counts: [],
			boardPlaces: 20,
		};
		const scene = calculateTableLayout(config, input);
		const settings = resolveLayoutSettings(
			config,
			scene.screenClass,
			input.game,
		);
		const moved = (at, position) => ({
			...scene,
			seats: scene.seats.map((s) =>
				s.at === at ? { ...s, plate: { ...s.plate, ...position } } : s,
			),
		});
		for (const at of ["top", "foot"]) {
			const plate = scene.seats.find((s) => s.at === at).plate;
			const y = at === "top" ? 0 : scene.box.height - plate.height;
			assert.deepEqual(findLayoutProblems(settings, moved(at, { y })), []);
			assert.ok(
				findLayoutProblems(
					settings,
					moved(at, { y: at === "top" ? -1 : y + 1 }),
				).some((p) => p.includes("leaves the table")),
			);
			assert.ok(
				findLayoutProblems(settings, moved(at, scene.board)).some((p) =>
					p.includes("board too close to plate"),
				),
			);
		}
		for (const at of ["left", "right"]) {
			const x =
				at === "left"
					? 0
					: scene.box.width - scene.seats.find((s) => s.at === at).plate.width;
			assert.ok(
				findLayoutProblems(settings, moved(at, { x })).some((p) =>
					p.includes("leaves the bark"),
				),
			);
		}
	});

	it("uses a seated plate position on Flash when it clears the board and furniture", () => {
		const input = {
			box: { width: 1440, height: 847 },
			seatCount: 4,
			turn: -1,
			counts: [6, 6, 6, 6],
		};
		const seated = calculateTableLayout(config, {
			...input,
			game: "last-card",
		});
		const flash = calculateTableLayout(config, {
			...input,
			game: "flash",
			counts: [],
			boardPlaces: 20,
		});
		const settings = resolveLayoutSettings(config, flash.screenClass, "flash");
		// the end plates keep to the board's axis; the side plates take the seated games' places where they clear
		for (const seat of seated.seats.filter(
			(other) => other.at !== "top" && other.at !== "foot",
		)) {
			const others = flash.seats.filter((s) => s.at !== seat.at);
			const plate = { ...seat.plate, height: config.plate.height };
			const proposed = {
				...flash,
				seats: [
					...others,
					{ ...flash.seats.find((s) => s.at === seat.at), plate },
				],
			};
			if (!findLayoutProblems(settings, proposed).length) {
				const actual = flash.seats.find((s) => s.at === seat.at);
				assert.deepEqual(
					[actual.plate, actual.anchor, actual.angle],
					[plate, seat.anchor, seat.angle],
				);
			}
		}
	});

	it("keeps the Flash end plates on the axis and the side plates in the seated places when scenery elsewhere collides", () => {
		const crowded = structuredClone(config);
		// Two critters share the foot of the table, away from all four candidate plates.
		crowded.critters.mushroom = { ...crowded.critters.hedgehog };
		const input = {
			box: { width: 1136, height: 600 },
			seatCount: 4,
			turn: -1,
			counts: [],
		};
		const seated = calculateTableLayout(crowded, {
			...input,
			game: "last-card",
		});
		const flash = calculateTableLayout(crowded, {
			...input,
			game: "flash",
			boardPlaces: 20,
		});
		assert.deepEqual(flash.problems, ["hedgehog too close to mushroom"]);
		const top = flash.seats.find((seat) => seat.at === "top");
		assert.equal(top.angle, 0);
		assert.deepEqual(top.anchor, {
			x: flash.ring.x,
			y: flash.ring.y - flash.ring.radiusY,
		});
		assert.equal(top.plate.x + top.plate.width / 2, flash.ring.x);
		// the foot plate keeps to the board's axis as the top one does; the side plates take the seated games' places
		const foot = flash.seats.find((seat) => seat.at === "foot");
		assert.equal(foot.plate.x + foot.plate.width / 2, flash.ring.x);
		for (const at of ["left", "right"]) {
			const actual = flash.seats.find((seat) => seat.at === at),
				shared = seated.seats.find((seat) => seat.at === at);
			assert.deepEqual(
				[actual.anchor, actual.angle, actual.plate],
				[
					shared.anchor,
					shared.angle,
					{ ...shared.plate, height: config.plate.height },
				],
				at,
			);
		}
	});
}

registerFlashBoardTiltCases();
