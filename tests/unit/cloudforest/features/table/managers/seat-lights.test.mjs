import assert from "node:assert/strict";
import { it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/seat-lights.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateTableLayout } from "../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableLayout as layout } from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { resolveLayoutSettings } from "../../../../../../src/cloudforest/engine/layout-settings.mjs";

it("keeps the previous hand light through a flight while refreshing the lantern", () => {
	const notices = [];
	const lantern = { left: 30, top: 20, width: 10, height: 8 };
	const turn = { key: "hand:0", x: 25, y: 30, width: 20, height: 10 };
	const deck = { key: "deck", x: 40, y: 15, width: 10, height: 8 };
	const state = runForestModules({
		paths: ["features/table/managers/seat-lights.mjs"],
		source:
			"applySeatLightOrder(['3']); ({ applySeatLights, applyTurnLightHold, clearTurnLightHold })",
		sandbox: {
			table: {},
			readTableTurnSeat: () => ({ id: "3" }),
			readSeatId: (seat) => seat.id,
			readTableBox: () => ({ left: 10, top: 3, width: 100 }),
			isHandTable: () => true,
			readLanternLight: () => lantern,
			paintLanternMask: (_, bounds) => notices.push(["lantern", bounds]),
			paintTurnLightState: (_, dim) => notices.push(["shade", dim]),
			paintTurnLight: (_, __, bounds) => notices.push(["hand", bounds]),
			paintActionLights: (_, bounds) => notices.push(["actions", bounds]),
			tableLayout: { turnLight: turn },
			tableScene: { lights: { actor: "3", seats: ["3"], deck: true } },
			gameData: { layout: {} },
			readBoardViews: () => ({
				layout: {
					resolveLayoutSettings,
					tableLights: (_settings, _layout, targetState) => {
						assert.equal(targetState.actor, 0);
						assert.deepEqual([...targetState.seats], [0]);
						assert.equal(targetState.deck, true);
						return [turn, deck];
					},
				},
			}),
		},
	});
	state.applyTurnLightHold();
	state.applySeatLights();
	assert.deepEqual(JSON.parse(JSON.stringify(notices)), [
		["lantern", { x: 25, y: 21, width: 10, height: 8 }],
	]);
	state.clearTurnLightHold();
	state.applySeatLights();
	assert.equal(notices[2][1], false);
	assert.deepEqual(Array.from(notices[3][1]), [deck]);
	assert.equal(notices[4][1], turn);
});

{
	startPageInputs();

	const gamesWithHands = ["last-card", "ladder", "collect"];

	const desktopTable = { width: 1440, height: 848 };

	const usualHand = 6;

	it("keeps the spotlight on the seat in turn when its hand is empty, where its first card would lie", () => {
		for (const game of gamesWithHands)
			for (const seatCount of [2, 3, 4])
				for (let turn = 0; turn < seatCount; turn++) {
					const counts = Array(seatCount).fill(usualHand);
					counts[turn] = 0;
					const table = calculateTableLayout(layout, {
						game,
						seatCount,
						box: desktopTable,
						turn,
						counts,
					});
					const seat = table.seats[turn];
					assert.ok(table.turnLight, [game, seatCount, turn].join(" "));
					const [start, end] = seat.lane;
					assert.ok(
						table.turnLight.x >= start && table.turnLight.x <= end,
						[game, seatCount, turn, "across"].join(" "),
					);
					const others = table.seats.filter(
						(other, index) => index !== turn && other.row,
					);
					assert.ok(
						others.every(
							(other) =>
								Math.hypot(
									other.row.x + other.row.width / 2 - table.turnLight.x,
									other.row.y + other.row.height / 2 - table.turnLight.y,
								) >
								Math.hypot(
									seat.anchor.x - table.turnLight.x,
									seat.anchor.y - table.turnLight.y,
								),
						),
						[game, seatCount, turn, "nearest"].join(" "),
					);
				}
	});

	it("gives every acting hand the same proportional spotlight in all hand games", () => {
		const handAndLight = [];
		for (const game of gamesWithHands)
			for (const seatCount of [2, 3, 4]) {
				const counts = Array(seatCount).fill(usualHand);
				for (let turn = 0; turn < seatCount; turn++) {
					const table = calculateTableLayout(layout, {
						game,
						seatCount,
						box: desktopTable,
						turn,
						counts,
					});
					const { width, height } = table.seats[turn].row;
					handAndLight.push([
						table.turnLight.width / width,
						table.turnLight.height / height,
					]);
				}
			}
		assert.ok(
			handAndLight.every((pair) =>
				pair.every(
					(ratio, axis) =>
						Math.abs(ratio - handAndLight[0][axis]) <
						Number.EPSILON * usualHand,
				),
			),
			JSON.stringify(handAndLight),
		);
	});
}
