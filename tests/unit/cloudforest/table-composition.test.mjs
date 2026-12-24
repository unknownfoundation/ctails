// The same physical table must serve the opening, every turn and the pause between turns.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { combinations } from "../../browser/shared/combinations.mjs";
import {
	layoutTable,
	findLayoutProblems,
	calculateDeckArrowBox as deckArrowBox,
} from "../../../src/cloudforest/features/table/managers/table-layout.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../src/cloudforest/features/table/managers/hand-layout.mjs";

import { TABLE_LAYOUT as config } from "../../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();
const games = ["last-card", "collect", "ladder"];
const boxes = [...config.proofBoxes];
for (let width = 1024; width <= 1440; width += 26)
	for (let height = 600; height <= 860; height += 26)
		boxes.push({ width, height });
const gap = (a, b) =>
	Math.hypot(
		Math.max(0, b.x - a.x - a.width, a.x - b.x - b.width),
		Math.max(0, b.y - a.y - a.height, a.y - b.y - b.height),
	);
// DOM rectangles at the four-seat Last card must-take address, measured in the baseline review build.
// The phone and tablet use CSS flow. Keeping those measurements independent lets the model replay them offline.
const arrowTables = [
	{
		width: 360,
		height: 780,
		deck: [57.75, 276.09375, 48, 67.1875],
		title: [16, 65, 85.5625, 76.6875],
		tools: [196, 79.34375, 148, 48],
		owl: [300, 145.6875, 44, 44],
		speech: [64.609375, 143.6875, 227.390625, 48],
		plates: [
			[16, 710.4375, 328, 52],
			[16, 359.28125, 328, 48.78125],
			[16, 573.65625, 328, 52],
			[16, 633.65625, 328, 68.78125],
		],
		least: 40.4,
	},
	{
		width: 768,
		height: 900,
		deck: [261.75, 303.59375, 48, 67.1875],
		title: [24, 53, 330.046875, 88.1875],
		tools: [374.484375, 73.09375, 369.515625, 48],
		owl: [672, 145.1875, 72, 72],
		speech: [436.609375, 157.1875, 227.390625, 48],
		plates: [
			[24, 386.78125, 720, 54.390625],
			[24, 449.171875, 720, 48.78125],
			[24, 619.453125, 720, 54.390625],
			[24, 681.84375, 720, 54.390625],
		],
		least: 99.2,
	},
	{
		width: 1024,
		height: 768,
		deck: [373.390625, 392, 79.296875, 111.015625],
		title: [24, 69, 165.859375, 93.390625],
		tools: [816, 61, 184, 48],
		owl: [928, 133, 72, 72],
		speech: [692.609375, 145, 227.390625, 48],
		plates: [
			[147.09375, 659.59375, 184, 72.171875],
			[77.59375, 315.640625, 216, 72.171875],
			[216, 110.1875, 184, 72.171875],
			[730.390625, 315.640625, 216, 72.171875],
		],
		least: 107.4,
	},
	{
		width: 1440,
		height: 847,
		deck: [525.5, 410.890625, 111.5, 156.09375],
		title: [24, 69, 184.046875, 133.390625],
		tools: [1046.484375, 61, 369.515625, 48],
		owl: [1304, 133, 72, 72],
		speech: [1068.609375, 145, 227.390625, 48],
		plates: [
			[208.796875, 735, 265, 72.171875],
			[117.796875, 329.328125, 236, 72.171875],
			[300.09375, 117.6875, 265, 72.171875],
			[1086.1875, 329.328125, 236, 72.171875],
		],
		least: 177.1,
	},
];
const measuredRect = ([x, y, width, height]) => ({ x, y, width, height });
// The owners' rule for one hand: its cards never change size as it grows; it closes towards the least step that keeps every
// corner tab whole, and past that it scrolls. The hand in turn is a share larger than every other hand.
function expectedHand(lane, count, cardWidth) {
	const available = lane[1] - lane[0],
		gaps = Math.max(0, count - 1);
	const fitted = gaps
		? available / (1 + gaps * config.leastStepShare)
		: cardWidth;
	return { cardWidth, isScrolling: fitted < cardWidth };
}
function expectedRow(scene, seat, count) {
	return expectedHand(
		seat.lane,
		count,
		scene.waitingWidth * (seat.isTurn ? config.turnCardShare : 1),
	);
}
function plateBlock(seat) {
	return { ...seat.plate, height: seat.plate.height + (seat.bar ?? 0) };
}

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
			const layout = layoutTable(config, {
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
					const outside = left ? seat.plate.x : seat.plate.x + seat.plate.width;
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

it("raises the aligned top unit and takes both side units to their widest shared position at 1440", () => {
	const base = structuredClone(config);
	Object.assign(base.ring, { topRise: 0, sideApproach: 0 });
	base.airToMiddle = 16;
	const input = {
		game: "last-card",
		box: { width: 1440, height: 847 },
		seatCount: 4,
		turn: 1,
		counts: [6, 12, 6, 6],
	};
	const before = layoutTable(base, input);
	const after = layoutTable(config, input);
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

it("lays a hand of twelve in turn and a waiting top hand of six at the owners’ screen at one card size, the twelve scrolling past the least step", () => {
	const input = {
		game: "last-card",
		box: { width: 1288, height: 607 },
		seatCount: 4,
		turn: 1,
		counts: [6, 12, 6, 6],
	};
	const table = layoutTable(config, input);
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
	const widerGap = layoutTable(
		{ ...config, airToMiddle: gap(table.centre.box, table.seats[1].row) + 1 },
		input,
	);
	assert.ok(widerGap.seats[1].row.cardWidth < table.seats[1].row.cardWidth);
});

it("gives Ladder a pile, an unobstructed middle and the common owl beside the hands", () => {
	const table = layoutTable(config, {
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

it("keeps every Flash plate clear of boards of twenty and thirty in every proof box and sweep box", (t) => {
	let tables = 0,
		singleSeatWidth;
	for (const input of combinations({
		box: boxes,
		boardPlaces: [20, 30],
		seatCount: [1, 2, 3, 4],
	})) {
		const scene = layoutTable(config, {
			...input,
			game: "flash",
			counts: [],
			turn: -1,
		});
		if (input.seatCount === 1) singleSeatWidth = scene.cardWidth;
		assert.equal(
			scene.cardWidth,
			singleSeatWidth,
			input.label + " keeps the same board when seats are added",
		);
		for (const seat of scene.seats)
			assert.ok(
				gap(scene.board, seat.plate) >= 16 - 1e-6,
				input.label + " " + seat.at,
			);
		for (const { at, plate } of scene.seats) {
			if (at === "top")
				assert.ok(plate.y + plate.height <= scene.ring.y, input.label + " top");
			if (at === "foot")
				assert.ok(plate.y >= scene.ring.y, input.label + " foot");
		}
		assert.deepEqual(scene.problems, [], input.label);
		tables++;
	}
	assert.equal(tables, 1536);
	t.diagnostic(tables + " Flash tables, 0 with problems");
});

it("stands the Flash board midway between the top and foot plates, its own air clear of each, the plates on its axis", () => {
	const air = config.games.flash.endPlateAir;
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
		const scene = layoutTable(config, {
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
			input.label + " " + above + " " + below,
		);
		assert.ok(
			Math.abs(above - below) <= 1,
			input.label + " midway " + above + " " + below,
		);
		for (const plate of [top, foot])
			assert.ok(
				Math.abs(
					plate.x + plate.width / 2 - (scene.board.x + scene.board.width / 2),
				) <= 1,
				input.label + " on the axis",
			);
		tables++;
	}
	assert.equal(tables, boxes.length * 6);
});

it("reports a Flash board nearer an end plate than its own air, though clear of it by the common air", () => {
	const clear = layoutTable(config, {
		box: { width: 1440, height: 847 },
		game: "flash",
		seatCount: 2,
		turn: -1,
		counts: [],
		boardPlaces: 20,
	});
	assert.deepEqual(findLayoutProblems(config, clear), []);
	const top = clear.seats.find((seat) => seat.at === "top");
	const nearer = config.air + (config.games.flash.endPlateAir - config.air) / 2;
	const lowered = {
		...top,
		plate: { ...top.plate, y: clear.board.y - nearer - top.plate.height },
	};
	const crowded = {
		...clear,
		seats: clear.seats.map((seat) => (seat === top ? lowered : seat)),
	};
	assert.ok(
		findLayoutProblems(config, crowded).some((issue) =>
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
			layoutTable(config, {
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
			JSON.stringify(box) + " foot height",
		);
		assert.ok(
			tables.every(
				(table) =>
					table.cardWidth === tables[0].cardWidth &&
					table.board.y === tables[0].board.y,
			),
			JSON.stringify(box) + " board",
		);
		for (const table of tables)
			for (const { at, plate } of table.seats) {
				if (at === "top" || at === "foot")
					assert.ok(
						Math.abs(plate.x + plate.width / 2 - table.ring.x) < 1e-9,
						JSON.stringify(box) + " " + at,
					);
			}
	}
});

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
	const actingTable = layoutTable(config, { ...input, turn: 0 }),
		waitingTable = layoutTable(config, { ...input, turn: 1 });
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
			actingRow.x + actingRow.width / 2 - (waitingRow.x + waitingRow.width / 2),
		) < 1e-9,
	);
	assert.equal(
		actingRow.cardWidth,
		waitingRow.cardWidth * config.turnCardShare,
	);
});

it("reports a card corner off the bark, a creature on a plate, and a board on the mushroom", () => {
	const input = {
		box: config.proofBoxes[0],
		game: "flash",
		seatCount: 1,
		turn: 0,
		counts: [],
		boardPlaces: 20,
	};
	const clear = layoutTable(config, input);
	assert.deepEqual(findLayoutProblems(config, clear), []);
	for (const name of ["owl", "hedgehog", "mushroom"]) {
		const broken = {
			...clear,
			creatures: { ...clear.creatures, [name]: clear.seats[0].plate },
		};
		assert.ok(
			findLayoutProblems(config, broken).some(
				(issue) => issue.includes(name) && issue.includes("plate"),
			),
		);
	}
	assert.ok(
		findLayoutProblems(config, {
			...clear,
			board: clear.creatures.mushroom,
		}).some((issue) => issue.includes("mushroom") && issue.includes("board")),
	);
	const handGame = layoutTable(config, {
		...input,
		game: "last-card",
		counts: [1],
		hands: [["face"]],
	});
	const seat = handGame.seats[0];
	const row = { ...seat.row, x: 0, y: 0 };
	assert.ok(
		findLayoutProblems(config, { ...handGame, seats: [{ ...seat, row }] }).some(
			(issue) => issue.includes("hand") && issue.includes("bark"),
		),
	);
});

it("allows a rim-crossing axis plate and still reports its table and clearance faults", () => {
	const input = {
		game: "flash",
		box: config.proofBoxes[0],
		seatCount: 4,
		turn: -1,
		counts: [],
		boardPlaces: 20,
	};
	const scene = layoutTable(config, input);
	const moved = (at, position) => ({
		...scene,
		seats: scene.seats.map((s) =>
			s.at === at ? { ...s, plate: { ...s.plate, ...position } } : s,
		),
	});
	for (const at of ["top", "foot"]) {
		const plate = scene.seats.find((s) => s.at === at).plate;
		const y = at === "top" ? 0 : scene.box.height - plate.height;
		assert.deepEqual(findLayoutProblems(config, moved(at, { y })), []);
		assert.ok(
			findLayoutProblems(
				config,
				moved(at, { y: at === "top" ? -1 : y + 1 }),
			).some((p) => p.includes("leaves the table")),
		);
		assert.ok(
			findLayoutProblems(config, moved(at, scene.board)).some((p) =>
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
			findLayoutProblems(config, moved(at, { x })).some((p) =>
				p.includes("leaves the bark"),
			),
		);
	}
});

it("keeps either extreme of the top card’s tilt on the bark at the smallest face size", () => {
	const counts = [6, 6, 6, 6],
		box = { width: 1180, height: 600 };
	const hands = counts.map((count) => Array(count).fill("card"));
	const scene = layoutTable(config, {
		game: "last-card",
		box,
		seatCount: 4,
		turn: 2,
		counts,
		hands,
	});
	assert.deepEqual(scene.problems, []);
	const { turn, shiftAcross, shift } = config.cardTilt;
	for (const direction of [-1, 1]) {
		const extreme = {
			rotate: turn * direction,
			dx: shiftAcross * direction,
			dy: shift * direction,
		};
		const seats = scene.seats.map((seat) =>
			seat.at === "top"
				? {
						...seat,
						row: {
							...seat.row,
							poses: [...seat.row.poses.slice(0, -1), extreme],
						},
					}
				: seat,
		);
		assert.ok(
			!findLayoutProblems(config, { ...scene, seats }).includes(
				"hand 2 leaves the bark",
			),
		);
	}
});

// A hand of twelve may now scroll past its least step, so the lane that cannot hold even one card is the defect a
// candidate carries into a one-card turn.
it("carries a candidate’s lane too narrow for one card into the current one-card turn", () => {
	const tight = structuredClone(config);
	tight.games["last-card"].axisHandWidth = 60;
	const table = layoutTable(tight, {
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

it("places every seat anchor on the common ring for every game and seat count", () => {
	for (const input of combinations({
		game: [...games, "flash"],
		seatCount: [1, 2, 3, 4],
		box: config.proofBoxes,
	})) {
		const { seats, ring } = layoutTable(config, {
			...input,
			turn: -1,
			counts: [],
			boardPlaces: 20,
		});
		for (const { at, anchor } of seats) {
			const radius = Math.hypot(
				(anchor.x - ring.x) / ring.radiusX,
				(anchor.y - ring.y) / ring.radiusY,
			);
			assert.ok(
				Math.abs(1 - radius) < 1e-9,
				input.label + " " + at + " radius " + radius,
			);
		}
	}
});

it("reuses the current furniture and drops it when the box changes", () => {
	const input = {
		game: "collect",
		seatCount: 3,
		counts: [1, 1, 1],
		turn: 0,
		box: config.proofBoxes[0],
	};
	const first = layoutTable(config, input);
	assert.equal(
		first.ring,
		layoutTable(config, { ...input, turn: 1, counts: [12, 1, 1] }).ring,
	);
	layoutTable(config, { ...input, box: config.proofBoxes[1] });
	assert.notEqual(first.ring, layoutTable(config, input).ring);
});

it("keeps the configured plate dimensions in real pixels when their scale changes", () => {
	const input = {
		game: "last-card",
		seatCount: 1,
		counts: [1],
		turn: 0,
		box: config.proofBoxes[2],
	};
	const physical = layoutTable(config, input).seats[0].plate;
	assert.equal(physical.width, config.plate.width);
	const scaled = structuredClone(config);
	scaled.realSizeKeys = scaled.realSizeKeys.filter((key) => key !== "width");
	assert.equal(
		layoutTable(scaled, input).seats[0].plate.width,
		config.plate.width * (input.box.width / config.designWidth),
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
	const centre = layoutTable(config, input).centre;
	const preferredGap = structuredClone(config);
	preferredGap.centre.spreadGapShare = 1;
	assert.deepEqual(
		layoutTable(preferredGap, { ...input, counts: [6] }).centre,
		centre,
	);
});

it("counts the owl and the plate bar when equally faulty card widths compete", () => {
	const crowded = structuredClone(config);
	Object.assign(crowded.creatures.owl, { top: 160, right: 410 });
	crowded.games["last-card"].cardWidth.low = 104;
	crowded.cardSteps = [96];
	const box = { width: 1288, height: 607 };
	// Both sizes leave the same twelve faults across the plain and barred plates.
	// Ignoring the owl and bars gives both zero intersecting area, so the larger size would win.
	const scene = layoutTable(crowded, {
		game: "last-card",
		box,
		seatCount: 2,
		turn: 0,
		counts: [12, 20],
	});
	assert.equal(scene.cardWidth, 96 * (box.width / crowded.designWidth));
	assert.ok(
		scene.problems.some(
			(issue) => issue.includes("owl") || issue.includes("speech"),
		),
	);
});

it("scrolls a hand only once its cards would close past the least step, which leaves every corner tab whole", () => {
	for (const input of combinations({
		game: games,
		box: config.proofBoxes,
		count: [0, 1, 11, 12, 13, 20, 30],
	})) {
		const scene = layoutTable(config, {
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
				input.label + " " + seat.at,
			);
			if (input.count > 1)
				assert.ok(seat.row.step >= least - 1e-9, input.label + " " + seat.at);
		}
	}
});

it("reports speech inside the clearance around the tools", () => {
	const clear = layoutTable(config, {
		game: "last-card",
		box: config.proofBoxes[0],
		seatCount: 4,
		turn: 0,
		counts: [1, 6, 12, 6],
	});
	assert.deepEqual(findLayoutProblems(config, clear), []);
	const speech = {
		...clear.speech,
		x: clear.head.tools.x,
		y: clear.head.tools.y + clear.head.tools.height + config.air - 1,
	};
	assert.ok(
		findLayoutProblems(config, { ...clear, speech }).includes(
			"tools too close to speech",
		),
	);
});

it("uses a seated plate position on Flash when it clears the board and furniture", () => {
	const input = {
		box: { width: 1440, height: 847 },
		seatCount: 4,
		turn: -1,
		counts: [6, 6, 6, 6],
	};
	const seated = layoutTable(config, { ...input, game: config.referenceGame });
	const flash = layoutTable(config, {
		...input,
		game: "flash",
		counts: [],
		boardPlaces: 20,
	});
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
		if (!findLayoutProblems(config, proposed).length) {
			const actual = flash.seats.find((s) => s.at === seat.at);
			assert.deepEqual(
				[actual.plate, actual.anchor, actual.angle],
				[plate, seat.anchor, seat.angle],
			);
		}
	}
});
it("keeps anchors on the same ring from one to four seats at both desktop sizes", () => {
	for (const box of [
		{ width: 1024, height: 600 },
		{ width: 1440, height: 847 },
	]) {
		const radii = [];
		for (const seatCount of [1, 2, 3, 4]) {
			const table = layoutTable(config, {
				game: "ladder",
				box,
				seatCount,
				turn: 0,
				counts: Array(seatCount).fill(6),
			});
			for (const { anchor } of table.seats) {
				radii.push(
					Math.hypot(
						(anchor.x - table.ring.x) / table.ring.radiusX,
						(anchor.y - table.ring.y) / table.ring.radiusY,
					),
				);
			}
		}
		assert.ok(radii.every((r) => Math.abs(r - 1) < 1e-9));
	}
});

it("keeps the Flash end plates on the axis and the side plates in the seated places when scenery elsewhere collides", () => {
	const crowded = structuredClone(config);
	// Two creatures share the foot of the table, away from all four candidate plates.
	crowded.creatures.mushroom = { ...crowded.creatures.hedgehog };
	const input = {
		box: { width: 1136, height: 600 },
		seatCount: 4,
		turn: -1,
		counts: [],
	};
	const seated = layoutTable(crowded, { ...input, game: "last-card" });
	const flash = layoutTable(crowded, {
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
it("judges the full arrow travel against each neighbour on the table", () => {
	const scene = layoutTable(config, {
		game: "last-card",
		box: { width: 1440, height: 847 },
		seatCount: 4,
		turn: 0,
		counts: [1, 6, 6, 6],
	});
	const arrow = scene.centre.arrow;
	assert.ok(arrow, "the take arrow occupies a box in the layout");
	assert.equal(arrow.width, 24);
	assert.equal(arrow.height, 28);
	assert.equal(
		arrow.x + arrow.width / 2,
		scene.centre.deck.x + scene.centre.deck.width / 2,
	);
	assert.equal(scene.centre.deck.y - (arrow.y + arrow.height), 16);
	assert.deepEqual(scene.problems, []);
	for (const [name, box] of [
		...Object.entries(scene.head),
		["owl", scene.creatures.owl],
		["speech", scene.speech],
		...scene.seats.map((seat) => ["plate " + seat.index, seat.plate]),
	]) {
		const collision = {
			...scene.centre,
			arrow: { ...arrow, x: box.x, y: box.y + box.height + config.air - 1 },
		};
		assert.ok(
			findLayoutProblems(config, { ...scene, centre: collision }).some(
				(issue) => issue.includes("arrow") && issue.includes(name),
			),
			name,
		);
	}
});

for (const {
	width,
	height,
	deck,
	title,
	tools,
	owl,
	speech,
	plates,
	least,
} of arrowTables) {
	it(
		"reserves the entire take arrow above the deck at " + width + "×" + height,
		() => {
			const stack = measuredRect(deck),
				arrow = deckArrowBox(config, stack);
			const furniture = {
				title,
				tools,
				owl,
				speech,
				...Object.fromEntries(
					plates.map((plate, index) => ["plate " + index, plate]),
				),
			};
			const gaps = [];
			for (const [name, dimensions] of Object.entries(furniture)) {
				const neighbour = measuredRect(dimensions);
				const measured = gap(arrow, neighbour);
				assert.ok(measured >= config.air, name + " gap " + measured);
				gaps.push(measured);
				// The top of the moving drawing reaches 44 px above the deck. Move only this
				// neighbour so its lower edge is on the clearance boundary, then one pixel inside it.
				const edge = {
					...neighbour,
					x: stack.x + stack.width / 2 - neighbour.width / 2,
					y: stack.y - 44 - 16 - neighbour.height,
				};
				const boundary = gap(arrow, edge),
					intrusion = gap(arrow, { ...edge, y: edge.y + 1 });
				assert.equal(boundary, 16, name);
				assert.equal(intrusion, 15, name);
				assert.ok(
					boundary >= config.air && intrusion < config.air,
					name + " clearance boundary",
				);
			}
			assert.equal(Number(Math.min(...gaps).toFixed(1)), least);
		},
	);
}
