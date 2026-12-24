import { it } from "node:test";
import { calculateTableLayout } from "../../../../../../support/cloudforest/desktop-layout-fixture.mjs";
import { TABLE_LAYOUT as config } from "../../../../../../../src/cloudforest/pages/page-settings.mjs";
import { combinations } from "../../../../../../browser/shared/combinations.mjs";
import { initializePageInputs } from "../../../../../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";

initializePageInputs();

const games = ["last-card", "collect", "ladder"];

it("places every seat anchor on the common ring for every game and seat count", () => {
	for (const input of combinations({
		game: [...games, "flash"],
		seatCount: [1, 2, 3, 4],
		box: config.proofBoxes,
	})) {
		const { seats, ring } = calculateTableLayout(config, {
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

it("keeps anchors on the same ring from one to four seats at both desktop sizes", () => {
	for (const box of [
		{ width: 1024, height: 600 },
		{ width: 1440, height: 847 },
	]) {
		const radii = [];
		for (const seatCount of [1, 2, 3, 4]) {
			const table = calculateTableLayout(config, {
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
