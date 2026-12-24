import { it } from "node:test";
import { calculateTableLayout } from "../../../../../../support/cloudforest/desktop-layout-fixture.mjs";
import { TABLE_LAYOUT as config } from "../../../../../../../src/cloudforest/pages/page-settings.mjs";
import { initializePageInputs } from "../../../../../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";

initializePageInputs();

it("keeps the configured plate dimensions in real pixels when their scale changes", () => {
	const input = {
		game: "last-card",
		seatCount: 1,
		counts: [1],
		turn: 0,
		box: config.proofBoxes[2],
	};
	const physical = calculateTableLayout(config, input).seats[0].plate;
	assert.equal(physical.width, config.plate.width);
	const scaled = structuredClone(config);
	scaled.realSizeKeys = scaled.realSizeKeys.filter((key) => key !== "width");
	assert.equal(
		calculateTableLayout(scaled, input).seats[0].plate.width,
		config.plate.width * (input.box.width / config.designWidth),
	);
});
