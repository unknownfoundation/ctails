import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindTableSeats,
	startGameTables,
} from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { tableLayoutSettings as layout } from "../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveTableArrangement } from "../../../../../../src/cloudforest/features/layout/layout.mjs";
import {
	applySeatLightOrder,
	applySeatLights,
	applyTurnLightHold,
	clearTurnLightHold,
} from "../../../../../../src/cloudforest/features/table/managers/seat-lights.mjs";
import { applyStoredTableScene } from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import {
	applyTableLayout,
	bindTableScenery,
	startTableScenery,
} from "../../../../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { calculateTableLayout } from "../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";

it("keeps the previous hand light through a flight while refreshing the lantern", async (test) => {
	const { page, play } = await active({ test, gameId: "last-card" });
	const surface = page.getElementById("table"),
		lantern = { left: 30, top: 20, width: 10, height: 8 };
	const turn = { key: "hand:0", x: 25, y: 30, width: 20, height: 10 };
	const deck = { key: "deck", x: 40, y: 15, width: 10, height: 8 };
	surface.getBoundingClientRect = () => ({
		left: 10,
		top: 3,
		width: 900,
		height: 700,
	});
	surface.setAttribute("data-hand-table", "");
	surface.querySelector(".glow").getBoundingClientRect = () => lantern;
	const seats = surface.querySelectorAll(".seat");
	for (const seat of seats) {
		seat.classList.toggle("is-turn", seat.dataset.seat === "3");
		const hand = seat.querySelector(".hand");
		hand.replaceChildren(
			...(play.table.zones[`hand:${seat.dataset.seat}`] ?? []).map((id) => {
				const row = page.createElement("li");
				row.dataset.card = id;
				return row;
			}),
		);
	}
	startGameTables(() => "tablet");
	bindTableSeats(seats);
	globalThis.window.requestAnimationFrame = () => undefined;
	globalThis.window.scrollY = 0;
	page.createElementNS = (_namespace, tag) => page.createElement(tag);
	const boardLayout = globalThis.window.CTales.forestBoards.layout;
	boardLayout.tableLights = (_settings, _layout, targetState) => {
		assert.equal(targetState.actor, 0);
		assert.deepEqual([...targetState.seats], [0]);
		assert.equal(targetState.deck, true);
		return [turn, deck];
	};
	bindTableScenery({
		resolveArrangement: resolveTableArrangement,
		applySeatLights: () => undefined,
		applySeatLightOrder,
	});
	test.after(() => Reflect.deleteProperty(globalThis, "ResizeObserver"));
	globalThis.ResizeObserver = class {
		observe = () => undefined;
	};
	startTableScenery();
	applyTableLayout(play.table);
	applySeatLightOrder(["3"]);
	applyStoredTableScene({ lights: { actor: "3", seats: ["3"], deck: true } });
	const shadeLantern = surface.querySelector(".shade-lantern"),
		shadeHand = surface.querySelector(".shade-hand"),
		glow = surface.querySelector(".turn-light");
	const before = shadeHand.outerHTML;
	applyTurnLightHold();
	applySeatLights();
	assert.deepEqual(
		[
			shadeLantern.getAttribute("cx"),
			shadeLantern.getAttribute("cy"),
			shadeLantern.getAttribute("rx"),
			shadeLantern.getAttribute("ry"),
		],
		["25", "21", "5", "4"],
	);
	assert.equal(shadeHand.outerHTML, before);
	assert.equal(surface.querySelector(".shade-actions").children.length, 0);
	clearTurnLightHold();
	applySeatLights();
	assert.equal(glow.hasAttribute("data-dim"), false);
	const hole = surface.querySelector(".shade-actions").children[0];
	assert.equal(hole.dataset.key, "deck");
	assert.deepEqual(
		[
			hole.getAttribute("cx"),
			hole.getAttribute("cy"),
			hole.getAttribute("rx"),
			hole.getAttribute("ry"),
		],
		["40", "15", "5", "4"],
	);
	assert.deepEqual(
		[
			shadeHand.getAttribute("cx"),
			shadeHand.getAttribute("cy"),
			shadeHand.getAttribute("rx"),
			shadeHand.getAttribute("ry"),
		],
		["25", "30", "10", "5"],
	);
});

{
	readPageInputs();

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
