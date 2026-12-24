import assert from "node:assert/strict";
import { it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../../../../../fixtures/cloudforest/table-proof-boxes.mjs";
import { combinations } from "../../../../../../support/cloudforest/combinations.mjs";

readPageInputs();

const games = ["last-card", "collect", "ladder"];

it("places every seat anchor on the common ring for every game and seat count", () => {
	const empty = Array.from(
		combinations({
			game: [...games, "flash"],
			seatCount: [1, 2, 3, 4],
			box: proofBoxes,
		}),
		(input) => ({
			...input,
			turn: -1,
			counts: [],
			boardPlaces: 20,
		}),
	);
	const opened = Array.from(
		combinations({
			game: ["ladder"],
			seatCount: [1, 2, 3, 4],
			box: [
				{ width: 1024, height: 600 },
				{ width: 1440, height: 847 },
			],
		}),
		(input) => ({
			...input,
			turn: 0,
			counts: Array(input.seatCount).fill(6),
		}),
	);
	for (const input of [...empty, ...opened]) {
		const { seats, ring } = calculateTableLayout(config, input);
		for (const { at, anchor } of seats) {
			const radius = Math.hypot(
				(anchor.x - ring.x) / ring.radiusX,
				(anchor.y - ring.y) / ring.radiusY,
			);
			assert.ok(
				Math.abs(1 - radius) < 1e-9,
				`${input.label} ${at} radius ${radius}`,
			);
		}
	}
});
