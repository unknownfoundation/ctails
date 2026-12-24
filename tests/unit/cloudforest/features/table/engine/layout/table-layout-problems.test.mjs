import assert from "node:assert/strict";
import { it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveLayoutSettings } from "../../../../../../../src/cloudforest/features/table/engine/layout/layout-settings.mjs";
import { findLayoutProblems } from "../../../../../../../src/cloudforest/features/table/engine/layout/table-layout-problems.mjs";
import {
	calculateTableLayout,
	gap,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../../../../../fixtures/cloudforest/table-proof-boxes.mjs";

readPageInputs();

it("keeps the reserved centre when spreading it would crowd the owl", () => {
	const settings = structuredClone(config);
	const owl = { right: 300, top: 140 };
	const speech = { width: 30, top: -100 };
	Object.assign(settings.critters.owl, owl, {
		speech: { ...settings.critters.owl.speech, ...speech },
	});
	for (const layer of Object.values(settings.screenClasses)) {
		if (layer.critters?.owl)
			Object.assign(layer.critters.owl, owl, {
				speech: {
					...settings.critters.owl.speech,
					...layer.critters.owl.speech,
					...speech,
				},
			});
	}
	const scene = calculateTableLayout(settings, {
		game: "last-card",
		seatCount: 2,
		box: { width: 1024, height: 600 },
		turn: 0,
		counts: [3, 3],
	});
	assert.ok(gap(scene.critters.owl, scene.centre.box) >= settings.air);
	assert.deepEqual(scene.problems, [
		"small hand in turn foot",
		"small hand in turn top",
	]);
});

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

it("reports a card corner off the bark, a critter on a plate, and a board on the mushroom", () => {
	const input = {
		box: proofBoxes[0],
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
			critters: { ...clear.critters, [name]: clear.seats[0].plate },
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
			board: clear.critters.mushroom,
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
		box: proofBoxes[0],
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
