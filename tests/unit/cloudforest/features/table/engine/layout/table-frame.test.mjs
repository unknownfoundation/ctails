import assert from "node:assert/strict";
import { it } from "node:test";
import { tableLayoutSettings as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../../../../../fixtures/cloudforest/table-proof-boxes.mjs";

readPageInputs();

it("keeps the configured plate dimensions in real pixels when their scale changes", () => {
	const input = {
		game: "last-card",
		seatCount: 1,
		counts: [1],
		turn: 0,
		box: proofBoxes[2],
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
