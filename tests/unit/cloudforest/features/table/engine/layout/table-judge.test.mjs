import { it } from "node:test";
import { findLayoutProblems } from "../../../../../../../src/cloudforest/features/table/engine/layout/table-judge.mjs";
import { resolveLayoutSettings } from "../../../../../../../src/cloudforest/engine/layout-settings.mjs";
import { calculateTableLayout } from "../../../../../../support/cloudforest/desktop-layout-fixture.mjs";
import { TABLE_LAYOUT as config } from "../../../../../../../src/cloudforest/pages/page-settings.mjs";
import { initializePageInputs } from "../../../../../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";

initializePageInputs();

it("keeps either extreme of the top card’s tilt on the bark at the smallest face size", () => {
	const counts = [6, 6, 6, 6],
		box = { width: 1180, height: 600 };
	const hands = counts.map((count) => Array(count).fill("card"));
	const scene = calculateTableLayout(config, {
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

it("reports a card corner off the bark, a creature on a plate, and a board on the mushroom", () => {
	const input = {
		box: config.proofBoxes[0],
		game: "flash",
		seatCount: 1,
		turn: 0,
		counts: [],
		boardPlaces: 20,
	};
	const clear = calculateTableLayout(config, input);
	const settings = resolveLayoutSettings(config, clear.screenClass, input.game);
	assert.deepEqual(findLayoutProblems(settings, clear), []);
	for (const name of ["owl", "hedgehog", "mushroom"]) {
		const broken = {
			...clear,
			creatures: { ...clear.creatures, [name]: clear.seats[0].plate },
		};
		assert.ok(
			findLayoutProblems(settings, broken).some(
				(issue) => issue.includes(name) && issue.includes("plate"),
			),
		);
	}
	assert.ok(
		findLayoutProblems(settings, {
			...clear,
			board: clear.creatures.mushroom,
		}).some((issue) => issue.includes("mushroom") && issue.includes("board")),
	);
	const handGame = calculateTableLayout(config, {
		...input,
		game: "last-card",
		counts: [1],
		hands: [["face"]],
	});
	const seat = handGame.seats[0];
	const row = { ...seat.row, x: 0, y: 0 };
	assert.ok(
		findLayoutProblems(config, {
			...handGame,
			seats: [{ ...seat, row }],
		}).some((issue) => issue.includes("hand") && issue.includes("bark")),
	);
});

it("reports speech inside the clearance around the tools", () => {
	const clear = calculateTableLayout(config, {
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
